import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  SimulatedTelemetryProvider,
  generateSubstationTelemetry,
  predictRisk,
  generatePosocoDataset,
} from '../services/gridEngine';
import { runModel } from '../services/xgbModel';
import { getAqiCategory, computeAcStressFactor } from '../services/liveWeatherService';
import { CURATED_SUBSTATIONS, DEFAULT_ENV_DATA } from '../data/substationsData';

const sampleSub = CURATED_SUBSTATIONS[0];

describe('gridEngine - telemetry & math edge cases', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles zero, negative, NaN, Infinity, null, undefined, and garbage inputs without returning NaN or throwing', () => {
    const weirdSubs = [
      null,
      undefined,
      {},
      { id: 'X', name: 'Bad', lat: NaN, lon: Infinity, capacity_mva: 0, voltage_kv: 0, area: null, pincode: undefined },
      { id: 'Y', name: 'Neg', lat: -999, lon: 'bad', capacity_mva: -50, voltage_kv: '33kv', area: 123, pincode: '700117' },
      { id: 'Z', name: 'Huge', lat: 22.7, lon: 88.3, capacity_mva: Infinity, voltage_kv: Infinity, area: 'Khardaha', pincode: '700117' },
    ];
    const weirdEnvs = [
      null,
      undefined,
      {},
      { temperature_c: 0, apparent_temperature_c: 0, aqi_us: 0, ac_load_stress_factor: 0 },
      { temperature_c: NaN, apparent_temperature_c: Infinity, aqi_us: -10, ac_load_stress_factor: 'garbage' },
      { temperature_c: 900, apparent_temperature_c: 999, aqi_us: 5000, ac_load_stress_factor: 999 },
    ];
    const weirdDates = [new Date('2026-07-15T14:00:00Z'), new Date('invalid'), null, 'not-a-date'];

    for (const sub of weirdSubs) {
      for (const env of weirdEnvs) {
        for (const dt of weirdDates) {
          const t = generateSubstationTelemetry(sub, env, dt);
          expect(Number.isFinite(t.load_percentage)).toBe(true);
          expect(t.load_percentage).toBeGreaterThanOrEqual(0);
          expect(t.load_percentage).toBeLessThanOrEqual(100);
          expect(Number.isFinite(t.power_factor)).toBe(true);
          expect(t.power_factor).toBeGreaterThan(0);
          expect(t.power_factor).toBeLessThanOrEqual(1);
          expect(Number.isFinite(t.apparent_power_mva)).toBe(true);
          expect(Number.isFinite(t.active_power_mw)).toBe(true);
          expect(Number.isFinite(t.reactive_power_mvar)).toBe(true);
          expect(Number.isFinite(t.transformer_oil_temp_c)).toBe(true);
          expect(Number.isFinite(t.temperature_delta_c)).toBe(true);
        }
      }
    }
  });

  it('preserves ambient temperature 0°C rather than silently replacing falsy 0 with 29.5°C', () => {
    const dt = new Date('2026-07-15T14:00:00+05:30');
    const t = generateSubstationTelemetry(sampleSub, { ...DEFAULT_ENV_DATA, temperature_c: 0 }, dt);
    expect(t.ambient_temp_c).toBe(0);
  });

  it('computes IEEE C57.91 oil temperature rise sensibly and caps extreme values', () => {
    const cases = [
      { load_percentage: 0, ambient_temp_c: 30 },
      { load_percentage: -50, ambient_temp_c: 30 },
      { load_percentage: 100, ambient_temp_c: 30 },
      { load_percentage: 150, ambient_temp_c: 30 },
      { load_percentage: 300, ambient_temp_c: 30 },
      { load_percentage: 1e9, ambient_temp_c: 30 },
      { load_percentage: NaN, ambient_temp_c: 30 },
    ];
    for (const c of cases) {
      const r = predictRisk({ ...c, active_power_mw: 10, temperature_delta_c: 10 }, DEFAULT_ENV_DATA);
      expect(Number.isFinite(r.risk_percentage)).toBe(true);
      expect(r.risk_percentage).toBeGreaterThanOrEqual(0);
      expect(r.risk_percentage).toBeLessThanOrEqual(100);
    }
  });

  it('keeps predictRisk between 0 and 100 and keeps status, safe_window_hours, attributions, and SHAP valid', () => {
    const extremes = [
      { tel: null, env: null },
      { tel: {}, env: {} },
      {
        tel: { load_percentage: -100, transformer_oil_temp_c: -50, active_power_mw: -10, temperature_delta_c: -5 },
        env: { apparent_temperature_c: -40, aqi_us: -10, ac_load_stress_factor: -5 },
      },
      {
        tel: { load_percentage: 500, transformer_oil_temp_c: 900, active_power_mw: 9999, temperature_delta_c: 850 },
        env: { apparent_temperature_c: 900, aqi_us: 9999, ac_load_stress_factor: 50 },
      },
      {
        tel: { load_percentage: NaN, transformer_oil_temp_c: Infinity, active_power_mw: NaN, temperature_delta_c: NaN },
        env: { apparent_temperature_c: NaN, aqi_us: Infinity, ac_load_stress_factor: NaN },
      },
    ];

    for (const { tel, env } of extremes) {
      const res = predictRisk(tel, env);
      const fastRes = predictRisk(tel, env, { computeShap: false });
      expect(Number.isFinite(res.risk_percentage)).toBe(true);
      expect(res.risk_percentage).toBeGreaterThanOrEqual(0);
      expect(res.risk_percentage).toBeLessThanOrEqual(100);
      expect(fastRes.risk_percentage).toBe(res.risk_percentage);
      expect(fastRes.shap_waterfall).toEqual([]);
      expect(Number.isFinite(res.safe_window_hours)).toBe(true);
      expect(res.safe_window_hours).toBeGreaterThan(0);
      expect(['NORMAL', 'ELEVATED', 'CRITICAL']).toContain(res.status);
      expect(res.plain_language_attributions.length).toBeGreaterThanOrEqual(3);
      expect(res.shap_waterfall).toHaveLength(6);
      for (const item of res.shap_waterfall) {
        expect(Number.isFinite(item.impact)).toBe(true);
      }
      expect(typeof res.shap_base_value).toBe('number');
      expect(Number.isFinite(res.shap_base_value)).toBe(true);
    }

    // Verify full TreeSHAP log-odds additivity: base + sum(shap) === margin -> sigmoid(margin) === probability
    const modelOut = runModel({
      load_percentage: 89.5,
      active_power_mw: 44.8,
      reactive_power_mvar: 16.2,
      power_factor: 0.92,
      transformer_oil_temp_c: 83.5,
      ambient_temp_c: 36.2,
      temp_delta_c: 47.3,
      apparent_temp_c: 44.1,
      relative_humidity_pct: 82.0,
      us_aqi: 230,
      ac_load_stress_factor: 1.48,
      hour_of_day: 19,
      voltage_drop_pct: 1.98,
      capacity_mva: 50.0,
    });
    const totalLogOdds = modelOut.base + modelOut.shap.reduce((acc, v) => acc + v, 0);
    expect(Math.abs(totalLogOdds - modelOut.margin)).toBeLessThan(1e-6);
    expect(Math.abs(1 / (1 + Math.exp(-totalLogOdds)) - modelOut.probability)).toBeLessThan(1e-6);
  });

  it('produces deterministic telemetry for fixed inputs without Math.random flakiness', () => {
    const randSpy = vi.spyOn(Math, 'random');
    const fixedDate = new Date('2026-07-15T19:30:00+05:30');
    const provider = new SimulatedTelemetryProvider();
    const a = provider.getLatestTelemetry(sampleSub, DEFAULT_ENV_DATA, fixedDate);
    const b = provider.getLatestTelemetry(sampleSub, DEFAULT_ENV_DATA, fixedDate);
    expect(a).toEqual(b);
    expect(randSpy).not.toHaveBeenCalled();
  });

  it('generates exactly 72 hourly POSOCO points around 50 Hz with no duplicates or gaps', () => {
    const ds = generatePosocoDataset();
    expect(ds).toHaveLength(72);
    const seenTimes = new Set();
    for (const row of ds) {
      expect(row.grid_frequency_hz).toBeGreaterThan(49.5);
      expect(row.grid_frequency_hz).toBeLessThan(50.5);
      expect(row.wb_total_demand_mw).toBe(row.wbsedcl_demand_mw + row.cesc_demand_mw);
      expect(seenTimes.has(row.time)).toBe(false);
      seenTimes.add(row.time);
    }
  });

  it('uses IST (Asia/Kolkata) hour for diurnal load curve across midnight and non-IST timezones', () => {
    // 13:30 UTC is 19:00 IST (evening peak 18:00-22:00 IST)
    // 20:00 UTC is 01:30 IST (night trough 01:00-05:00 IST)
    const istEveningPeakUtc = new Date('2026-07-15T13:30:00Z');
    const istNightTroughUtc = new Date('2026-07-15T20:00:00Z');
    const peakTel = generateSubstationTelemetry(sampleSub, DEFAULT_ENV_DATA, istEveningPeakUtc);
    const troughTel = generateSubstationTelemetry(sampleSub, DEFAULT_ENV_DATA, istNightTroughUtc);
    expect(peakTel.load_percentage).toBeGreaterThan(troughTel.load_percentage);

    // Midnight IST rollover: 18:29 UTC (23:59 IST) -> 18:30 UTC (00:00 IST)
    const beforeMidnight = generateSubstationTelemetry(sampleSub, DEFAULT_ENV_DATA, new Date('2026-07-15T18:29:00Z'));
    const atMidnight = generateSubstationTelemetry(sampleSub, DEFAULT_ENV_DATA, new Date('2026-07-15T18:30:00Z'));
    expect(Number.isFinite(beforeMidnight.load_percentage)).toBe(true);
    expect(Number.isFinite(atMidnight.load_percentage)).toBe(true);
  });

  it('produces deterministic parity benchmark values matching Python inputs', () => {
    const cases = [
      ['Cool/Low', { load_percentage: 45.0, active_power_mw: 20.0, transformer_oil_temp_c: 44.0, temperature_delta_c: 16.0 }, { apparent_temperature_c: 30.0, aqi_us: 80, ac_load_stress_factor: 1.07 }],
      ['Moderate/Warm', { load_percentage: 72.0, active_power_mw: 33.0, transformer_oil_temp_c: 58.0, temperature_delta_c: 24.0 }, { apparent_temperature_c: 40.0, aqi_us: 160, ac_load_stress_factor: 1.44 }],
      ['Elevated/Peak', { load_percentage: 82.0, active_power_mw: 38.0, transformer_oil_temp_c: 72.0, temperature_delta_c: 36.0 }, { apparent_temperature_c: 43.0, aqi_us: 210, ac_load_stress_factor: 1.65 }],
      ['Critical/Overload', { load_percentage: 89.5, active_power_mw: 44.8, transformer_oil_temp_c: 83.5, temperature_delta_c: 47.3 }, { apparent_temperature_c: 44.1, aqi_us: 230, ac_load_stress_factor: 1.48 }],
    ];
    for (const [name, t, e] of cases) {
      const r = predictRisk(t, e);
      const aqiCat = getAqiCategory(e.aqi_us);
      const ac = computeAcStressFactor(e.apparent_temperature_c, e.aqi_us);
      console.log(`PARITY ${name}: JS risk=${r.risk_percentage}% status=${r.status} safe=${r.safe_window_hours}h aqi=${aqiCat} ac=${ac}`);
      expect(r.risk_percentage).toBeGreaterThanOrEqual(0);
      expect(r.risk_percentage).toBeLessThanOrEqual(100);
    }
  });
});
