import datetime
from unittest.mock import patch
import numpy as np
import pandas as pd
import pytest

from src import model_trainer
from src.model_trainer import (
    FEATURE_NAMES,
    ThermalOverloadPredictor,
    generate_synthetic_training_data,
    load_real_training_data,
)
from src.demand_response import DemandResponseEngine
from src.posoco_loader import load_posoco_wb_dataset
from src.weather_aqi import get_aqi_category, compute_ac_stress_factor
from src.geo_substations import CURATED_SUBSTATIONS, get_substation_by_pincode, query_overpass_substations
from src.mqtt_streamer import SmartGridTelemetryStreamer


def test_predict_risk_all_hours_and_midnight():
    predictor = ThermalOverloadPredictor()
    tel = {
        "load_percentage": 80.0,
        "active_power_mw": 38.0,
        "reactive_power_mvar": 12.0,
        "power_factor": 0.93,
        "transformer_oil_temp_c": 75.0,
        "ambient_temp_c": 34.0,
        "capacity_mva": 50.0,
        "voltage_kv": 33.0,
    }
    env = {
        "temperature_c": 34.0,
        "apparent_temperature_c": 41.0,
        "relative_humidity_pct": 78.0,
        "aqi_us": 185,
        "ac_load_stress_factor": 1.35,
    }
    for hour in list(range(24)) + [23, 0]:
        dt = datetime.datetime(2026, 7, 15, hour, 59 if hour == 23 else 0, 0)
        with patch("src.model_trainer.datetime") as mock_dt:
            mock_dt.now.return_value = dt
            res = predictor.predict_risk(tel, env)
            assert res["features"]["hour_of_day"] == dt.hour
            assert 0.0 <= res["risk_percentage"] <= 100.0
            assert len(res["shap_values"]) == len(FEATURE_NAMES)


def test_training_pipeline_metrics_and_corrupted_model_recovery(tmp_path, monkeypatch):
    model_file = tmp_path / "xgb.json"
    monkeypatch.setattr(model_trainer, "MODEL_PATH", str(model_file))

    # Deterministic synthetic generation
    df1 = generate_synthetic_training_data(300)
    df2 = generate_synthetic_training_data(300)
    assert df1.equals(df2)
    assert list(df1[FEATURE_NAMES].columns) == FEATURE_NAMES

    # Train from scratch when model file is missing
    predictor = ThermalOverloadPredictor(real_csv_path=str(tmp_path / "nonexistent.csv"))
    assert model_file.exists()
    assert isinstance(predictor.training_metrics, dict)
    for key in ("accuracy", "precision", "recall", "f1", "roc_auc", "brier_score"):
        assert key in predictor.training_metrics
        assert 0.0 <= predictor.training_metrics[key] <= 1.0

    # Corrupt model file -> should recover cleanly by retraining
    model_file.write_text("{corrupt json", encoding="utf-8")
    recovered = ThermalOverloadPredictor(real_csv_path=str(tmp_path / "nonexistent.csv"))
    assert recovered.model is not None
    assert recovered.explainer is not None


def test_predict_risk_bad_inputs_and_batch_shap_shapes():
    predictor = ThermalOverloadPredictor()
    bad_cases = [
        ({}, {}),
        (
            {"load_percentage": float("nan"), "transformer_oil_temp_c": None, "capacity_mva": "abc"},
            {"temperature_c": "bad", "apparent_temperature_c": float("inf"), "aqi_us": -10},
        ),
        (
            {"load_percentage": 500, "transformer_oil_temp_c": 900, "capacity_mva": 0},
            {"temperature_c": 900, "apparent_temperature_c": 900, "aqi_us": 5000, "ac_load_stress_factor": 99},
        ),
    ]
    for tel, env in bad_cases:
        res = predictor.predict_risk(tel, env)
        assert np.isfinite(res["risk_percentage"])
        assert 0.0 <= res["risk_percentage"] <= 100.0
        for v in res["shap_values"].values():
            assert np.isfinite(v)

    # Large batch SHAP performance & shape check
    batch_df = generate_synthetic_training_data(500)[FEATURE_NAMES]
    shap_vals = predictor.explainer.shap_values(batch_df)
    assert np.asarray(shap_vals).shape[0] == 500

    # High heat index + high AQI should not label apparent_temp as "keeping grid safe" due to formula mismatch
    res_hot = predictor.predict_risk(
        {"load_percentage": 89.5, "active_power_mw": 44.8, "reactive_power_mvar": 16.2, "power_factor": 0.92,
         "transformer_oil_temp_c": 83.5, "ambient_temp_c": 36.2, "capacity_mva": 50.0, "voltage_kv": 31.8},
        {"temperature_c": 36.2, "apparent_temperature_c": 44.1, "relative_humidity_pct": 82.0, "aqi_us": 230, "ac_load_stress_factor": 1.48},
    )
    assert res_hot["features"]["voltage_drop_pct"] == pytest.approx((89.5 / 100.0 - 0.5) * 5.0, abs=0.05)


def test_real_training_data_chronological_sort_and_validation(tmp_path):
    csv_path = tmp_path / "real.csv"
    df = generate_synthetic_training_data(50)
    # Shuffle and attach unsorted timestamps to verify chronological sorting
    df["timestamp"] = pd.date_range("2026-07-01", periods=50, freq="h")[::-1]
    df.to_csv(csv_path, index=False)
    loaded = load_real_training_data(str(csv_path))
    assert len(loaded) == 50
    assert loaded["timestamp"].is_monotonic_increasing


def test_demand_response_bounds_and_idempotency():
    engine = DemandResponseEngine()
    zero_sub = {"substation_id": "WB_SS_01", "substation_name": "Khardaha", "pincode": "700117", "area": "Khardaha", "capacity_mva": 0.0, "active_power_mw": 0.0, "load_percentage": 0.0}
    trig_zero = engine.calculate_dr_trigger(zero_sub, risk_percentage=10.0)
    assert trig_zero["trigger_needed"] is False
    assert trig_zero["required_mw_reduction"] == 0.0

    # Zero required_mw should not dispatch 120+ SMS notifications
    res_zero = engine.execute_automated_dr_dispatch(zero_sub, required_mw=0.0)
    assert res_zero["target_consumers_notified"] == 0
    assert res_zero["achieved_mw_reduction"] == 0.0

    # Active curtailment must never exceed active_power_mw (>100% curtailment)
    small_sub = {"substation_id": "WB_SS_02", "substation_name": "Rahara", "pincode": "700118", "area": "Rahara", "capacity_mva": 10.0, "active_power_mw": 2.0, "load_percentage": 85.0}
    d1 = engine.execute_automated_dr_dispatch(small_sub, required_mw=1.5)
    assert d1["achieved_mw_reduction"] <= 2.0

    # Idempotency: immediate duplicate dispatch for same substation returns existing active dispatch
    d2 = engine.execute_automated_dr_dispatch(small_sub, required_mw=1.5)
    assert d2["dispatch_id"] == d1["dispatch_id"]


def test_posoco_loader_bad_empty_and_duplicate_csv(tmp_path):
    # Empty CSV
    empty_csv = tmp_path / "empty.csv"
    empty_csv.write_text("", encoding="utf-8")
    df_empty = load_posoco_wb_dataset(filepath=str(empty_csv), prefer_live=False)
    assert len(df_empty) > 0

    # Bad dates & duplicate timestamps
    bad_csv = tmp_path / "bad.csv"
    pd.DataFrame({
        "timestamp": ["not-a-date", "2026-07-01 01:00:00", "2026-07-01 01:00:00"],
        "wb_total_demand_mw": [7000, 7100, 7200],
        "cesc_demand_mw": [2000, 2000, 2000],
        "wbsedcl_demand_mw": [5000, 5100, 5200],
        "grid_frequency_hz": [50.0, 50.0, 50.0],
    }).to_csv(bad_csv, index=False)
    df_clean = load_posoco_wb_dataset(filepath=str(bad_csv), prefer_live=False)
    assert df_clean["timestamp"].is_unique
    assert not df_clean["timestamp"].isna().any()


def test_weather_geo_and_mqtt_modules():
    assert get_aqi_category(50) == "Good"
    assert get_aqi_category(150) == "Unhealthy for Sensitive Groups"
    assert get_aqi_category(151) == "Unhealthy"
    assert get_aqi_category(301) == "Hazardous"
    assert compute_ac_stress_factor(20.0, 40) == 1.0
    assert compute_ac_stress_factor(900.0, 99999) <= 2.5

    assert len(CURATED_SUBSTATIONS) == 50
    assert get_substation_by_pincode("999999")[0]["id"] == "WB_SS_01"

    with patch("src.geo_substations.requests.post", side_effect=RuntimeError("offline")):
        stations, src = query_overpass_substations(return_source=True)
        assert len(stations) == 50
        assert src == "curated_catalog_fallback"

    streamer = SmartGridTelemetryStreamer()
    assert streamer.enable_mqtt is False
    assert streamer.use_tls is True
    assert len(streamer.get_latest_telemetry()) == 50


def test_app_py_caching_and_session_state_integrity():
    with open("app.py", "r", encoding="utf-8") as f:
        src = f.read()
    assert "st.session_data" not in src
    assert "st.session_state" in src
    assert "@st.cache_data" in src
    assert "@st.cache_resource" in src

