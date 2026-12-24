// Physics-guided Smart Grid Digital Twin Simulation Engine
// IEEE Std C57.91 Transformer Thermal Loading + Open-Meteo Environmental Correlation

import { DEFAULT_ENV_DATA } from '../data/substationsData';
import { predictProbability, runModel, FEATURE_NAMES } from './xgbModel';

function finiteOr(value, fallback) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return fallback;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getValidDate(input) {
  if (input instanceof Date && Number.isFinite(input.getTime())) {
    return input;
  }
  return new Date();
}

function getIstHourFraction(date) {
  const istMs = date.getTime() + 330 * 60 * 1000;
  const istDate = new Date(istMs);
  return istDate.getUTCHours() + istDate.getUTCMinutes() / 60;
}

function formatIstHourLabel(date) {
  const istMs = date.getTime() + 330 * 60 * 1000;
  const d = new Date(istMs);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mon = months[d.getUTCMonth()];
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${mon} ${day}, ${hh}:${mm} IST`;
}

/**
 * Base Abstract Class for Substation Telemetry Providers
 */
export class TelemetryProvider {
  constructor(sourceName = "Unknown") {
    if (this.constructor === TelemetryProvider) {
      throw new Error("TelemetryProvider is an abstract base class and cannot be instantiated directly.");
    }
    this.source = sourceName;
    this.sourceTag = "Unknown";
  }

  /**
   * Return latest telemetry for a given substation and environmental conditions.
   * @param {Object} _substation Substation metadata
   * @param {Object} _envData Live or default environmental readings
   * @param {Date} _now Current timestamp
   * @returns {Object} Telemetry payload with telemetry_source field
   */
  getLatestTelemetry(_substation, _envData, _now) {
    throw new Error("getLatestTelemetry() must be implemented by subclass.");
  }
}

/**
 * Simulated Telemetry Provider
 * Physics-guided Smart Grid Digital Twin Simulation Engine
 * Calibrated using IEEE Std C57.91 Transformer Thermal Loading + Open-Meteo Environmental Correlation
 */
export class SimulatedTelemetryProvider extends TelemetryProvider {
  constructor() {
    super("Simulated (Physics Engine)");
    this.sourceTag = "Simulated";
  }

  getLatestTelemetry(substation, envData = DEFAULT_ENV_DATA, now = new Date()) {
    const sub = substation && typeof substation === 'object' ? substation : {};
    const env = envData && typeof envData === 'object' ? envData : DEFAULT_ENV_DATA;
    const validNow = getValidDate(now);
    const hour = getIstHourFraction(validNow);

    // Baseline load curve for West Bengal (IST): Peak 18:00 - 22:00, secondary peak 11:00 - 16:00
    let baseLoadRatio = 0.58;
    if (hour >= 18 && hour <= 22) {
      baseLoadRatio = 0.78;
    } else if (hour >= 11 && hour <= 16) {
      baseLoadRatio = 0.70;
    } else if (hour >= 1 && hour <= 5) {
      baseLoadRatio = 0.44;
    }

    // Locality specific offsets (Industrial vs IT Hub vs Residential)
    const area = typeof sub.area === 'string' ? sub.area : '';
    const pincode = typeof sub.pincode === 'string' ? sub.pincode : '';
    let localityMultiplier = 1.0;
    if (area.includes("Industrial") || area.includes("Taratala")) {
      localityMultiplier = 1.08;
    } else if (area.includes("Salt Lake") || area.includes("BBD Bagh")) {
      localityMultiplier = 1.04;
    } else if (pincode === "700117" || pincode === "700118") {
      // Khardaha / Rahara target area
      localityMultiplier = 0.94;
    }

    // AC Stress Factor impact (heat index + closed room surge)
    const acFactor = clamp(finiteOr(env.ac_load_stress_factor, 1.35), 1.0, 2.5);
    const acMultiplier = 0.85 + 0.15 * acFactor;

    // Pseudo-random deterministic jitter (no Math.random)
    const lat = clamp(finiteOr(sub.lat, 22.7196), -90, 90);
    const jitter = Math.sin(validNow.getTime() / 8000 + lat * 100) * 0.04;

    const rawLoadPct = (baseLoadRatio * localityMultiplier * acMultiplier + jitter) * 100;
    const loadPct = Math.round(clamp(finiteOr(rawLoadPct, 65), 35, 96) * 10) / 10;

    const capacityMva = clamp(finiteOr(sub.capacity_mva, 50), 1, 1000);
    const voltageKv = clamp(finiteOr(sub.voltage_kv, 33), 1, 765);

    const powerFactor = clamp(
      Math.round((0.91 + Math.cos(validNow.getTime() / 15000) * 0.03) * 1000) / 1000,
      0.7,
      1.0
    );
    const apparentMva = Math.round(capacityMva * (loadPct / 100) * 10) / 10;
    const activePowerMw = Math.round(apparentMva * powerFactor * 10) / 10;
    const reactivePowerMvar = Math.round(Math.sqrt(Math.max(0, apparentMva ** 2 - activePowerMw ** 2)) * 10) / 10;

    // IEEE Std C57.91: delta_T = rated_delta_T * (load_ratio ** 1.6), capped sensibly
    const ratedDeltaT = 40.0;
    const loadRatio = clamp(loadPct / 100, 0, 3);
    const tempDelta = Math.round(clamp(ratedDeltaT * Math.pow(loadRatio, 1.6), 0, 120) * 10) / 10;
    const ambientTemp = clamp(finiteOr(env.temperature_c, 29.5), -20, 60);
    const oilTemp = Math.round(clamp(ambientTemp + tempDelta, -20, 160) * 10) / 10;

    return {
      substation_id: sub.id || 'UNKNOWN_SS',
      timestamp: validNow.toISOString(),
      load_percentage: loadPct,
      capacity_mva: capacityMva,
      active_power_mw: activePowerMw,
      apparent_power_mva: apparentMva,
      reactive_power_mvar: reactivePowerMvar,
      power_factor: powerFactor,
      transformer_oil_temp_c: oilTemp,
      ambient_temp_c: ambientTemp,
      temperature_delta_c: tempDelta,
      voltage_kv: voltageKv,
      telemetry_source: "Simulated",
      provider_name: this.source
    };
  }
}

/**
 * Live SCADA Telemetry Provider (Stub / Integration Point)
 */
export class LiveSCADATelemetryProvider extends TelemetryProvider {
  constructor(config = {}) {
    super("Live SCADA (WBSEDCL / CESC)");
    this.brokerUrl = config.brokerUrl || null;
    this.authToken = config.authToken || null;
    this.isConnected = false;
    this.sourceTag = "Live SCADA";
  }

  getLatestTelemetry(substation, _envData, _now) {
    const sub = substation && typeof substation === 'object' ? substation : { name: 'Unknown', operator: 'Unknown' };
    throw new Error(
      `LiveSCADATelemetryProvider: Real-time SCADA access for ${sub.name} (${sub.operator}) ` +
      `is not configured. Utility credentials (broker URL, mTLS cert) must be provided.`
    );
  }
}

// Active singleton telemetry provider
let activeTelemetryProvider = new SimulatedTelemetryProvider();

export function setTelemetryProvider(provider) {
  if (!(provider instanceof TelemetryProvider)) {
    throw new Error("Invalid provider: must inherit from TelemetryProvider");
  }
  activeTelemetryProvider = provider;
}

export function getActiveTelemetryProvider() {
  return activeTelemetryProvider;
}

export function generateSubstationTelemetry(substation, envData = DEFAULT_ENV_DATA, now = new Date()) {
  return activeTelemetryProvider.getLatestTelemetry(substation, envData, now);
}

/**
 * Predict 4-Hour Outage Risk using the trained XGBoost model in the browser
 */
export function predictRisk(telemetry, envData = DEFAULT_ENV_DATA, { computeShap = true } = {}) {
  const tel = telemetry && typeof telemetry === 'object' ? telemetry : {};
  const env = envData && typeof envData === 'object' ? envData : DEFAULT_ENV_DATA;

  const loadPct = clamp(finiteOr(tel.load_percentage, 65.0), 0.0, 200.0);
  const activeMw = clamp(finiteOr(tel.active_power_mw, 25.0), 0.0, 1000.0);
  const reactiveMvar = clamp(finiteOr(tel.reactive_power_mvar, 8.0), 0.0, 1000.0);
  const powerFactor = clamp(finiteOr(tel.power_factor, 0.94), 0.5, 1.0);
  const oilTemp = clamp(finiteOr(tel.transformer_oil_temp_c, 68.0), -20.0, 160.0);
  const rawAmb = env.temperature_c !== undefined ? env.temperature_c : tel.ambient_temp_c;
  const ambTemp = clamp(finiteOr(rawAmb, 34.0), -20.0, 60.0);
  const tempDelta = Math.round(Math.max(0.0, oilTemp - ambTemp) * 10) / 10;
  const heatIndex = clamp(finiteOr(env.apparent_temperature_c, 41.0), -20.0, 75.0);
  const humidity = clamp(finiteOr(env.relative_humidity_pct, 75.0), 0.0, 100.0);
  const aqi = Math.round(clamp(finiteOr(env.aqi_us, 185), 0, 500));
  const acFactor = clamp(finiteOr(env.ac_load_stress_factor, 1.35), 1.0, 2.5);
  const capacityMva = clamp(finiteOr(tel.capacity_mva, 50.0), 1.0, 1000.0);
  const voltageDropPct = Math.round(((loadPct / 100.0 - 0.5) * 5.0) * 100) / 100;

  let tsDate = null;
  if (tel.timestamp) {
    const parsed = new Date(tel.timestamp);
    if (Number.isFinite(parsed.getTime())) {
      tsDate = parsed;
    }
  }
  const hourOfDay = Math.floor(getIstHourFraction(tsDate || new Date()));

  const features = {
    load_percentage: loadPct,
    active_power_mw: activeMw,
    reactive_power_mvar: reactiveMvar,
    power_factor: powerFactor,
    transformer_oil_temp_c: oilTemp,
    ambient_temp_c: ambTemp,
    temp_delta_c: tempDelta,
    apparent_temp_c: heatIndex,
    relative_humidity_pct: humidity,
    us_aqi: aqi,
    ac_load_stress_factor: acFactor,
    hour_of_day: hourOfDay,
    voltage_drop_pct: voltageDropPct,
    capacity_mva: capacityMva,
  };

  const result = computeShap ? runModel(features) : predictProbability(features);
  const riskPct = Math.round(clamp(result.probability * 100, 0, 100) * 10) / 10;

  // Safe window estimation matching src/model_trainer.py piecewise formula
  let safeWindowHours;
  if (riskPct >= 75) {
    safeWindowHours = Math.round(Math.max(0.75, 4.0 - (riskPct - 75) * 0.1) * 10) / 10;
  } else if (riskPct >= 45) {
    safeWindowHours = Math.round(Math.max(1.8, 5.0 - (riskPct - 45) * 0.08) * 10) / 10;
  } else {
    safeWindowHours = Math.round(Math.min(8.0, 5.5 + (45 - riskPct) * 0.05) * 10) / 10;
  }

  let status = "NORMAL";
  let statusText = "Grid Stable: No Power Outage Expected";
  if (riskPct >= 75) {
    status = "CRITICAL";
    statusText = "Critical Thermal Overload Imminent: High Outage Risk";
  } else if (riskPct >= 45) {
    status = "ELEVATED";
    statusText = "Elevated Grid Stress: Minor Outage Risk";
  }

  const attributions = [
    `Monsoon heat index (${heatIndex}°C apparent) elevates continuous residential AC compressor cycle duty.`,
    `Ambient PM2.5/AQI (${aqi}) discourages natural ventilation, sustaining +${Math.round((acFactor - 1) * 100)}% anomalous load.`,
    `Transformer internal oil temperature is currently ${oilTemp}°C (+${tempDelta}°C above ambient).`,
    `Current feeder loading is at ${loadPct}% of nominal rated capacity (${activeMw} MW).`
  ];

  const shapWaterfall = computeShap
    ? result.shap
        .map((val, idx) => ({
          feature: FEATURE_NAMES.at(idx),
          impact: Math.round(val * 10000) / 10000,
        }))
        .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
        .slice(0, 6)
    : [];

  return {
    risk_percentage: riskPct,
    safe_window_hours: safeWindowHours,
    status,
    statusText,
    plain_language_attributions: attributions,
    shap_waterfall: shapWaterfall,
    shap_base_value: result.base
  };
}

/**
 * Generate 72-hour POSOCO / SLDC Diurnal Load Curve Data (IST-anchored)
 */
export function generatePosocoDataset(referenceDate = new Date()) {
  const data = [];
  const baseDate = getValidDate(referenceDate);

  for (let i = 71; i >= 0; i--) {
    const timestamp = new Date(baseDate.getTime() - i * 3600 * 1000);
    const hour = Math.floor(getIstHourFraction(timestamp));

    const diurnalCurve = Math.sin(((hour - 5) / 24) * Math.PI * 2);
    const totalMw = Math.round(8200 + diurnalCurve * 1400 + Math.sin(i * 0.8) * 180);
    const wbsedclMw = Math.round(totalMw * 0.68 + Math.cos(i * 0.5) * 90);
    const cescMw = totalMw - wbsedclMw;

    const freqHz = Math.round((49.95 + Math.sin(i * 1.2) * 0.06) * 100) / 100;
    const apparentTemp = Math.round((34.0 + diurnalCurve * 6.5 + Math.sin(i) * 1.5) * 10) / 10;
    const ambientTemp = Math.round((28.5 + diurnalCurve * 4.0 + Math.cos(i) * 1.0) * 10) / 10;

    data.push({
      time: formatIstHourLabel(timestamp),
      wb_total_demand_mw: totalMw,
      wbsedcl_demand_mw: wbsedclMw,
      cesc_demand_mw: cescMw,
      grid_frequency_hz: freqHz,
      apparent_temp_c: apparentTemp,
      ambient_temp_c: ambientTemp
    });
  }

  return data;
}
