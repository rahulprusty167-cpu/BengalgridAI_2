import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getAqiCategory,
  computeAcStressFactor,
  fetchLiveEnvironmentalData,
  __clearWeatherCacheForTests,
} from '../services/liveWeatherService';

describe('liveWeatherService - boundaries, caching, and network resilience', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-15T12:00:00Z'));
    if (typeof __clearWeatherCacheForTests === 'function') {
      __clearWeatherCacheForTests();
    }
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('classifies AQI boundaries accurately and handles invalid inputs', () => {
    expect(getAqiCategory(0)).toBe('Good');
    expect(getAqiCategory(50)).toBe('Good');
    expect(getAqiCategory(51)).toBe('Moderate');
    expect(getAqiCategory(100)).toBe('Moderate');
    expect(getAqiCategory(101)).toBe('Unhealthy for Sensitive Groups');
    expect(getAqiCategory(150)).toBe('Unhealthy for Sensitive Groups');
    expect(getAqiCategory(151)).toBe('Unhealthy');
    expect(getAqiCategory(200)).toBe('Unhealthy');
    expect(getAqiCategory(201)).toBe('Very Unhealthy');
    expect(getAqiCategory(300)).toBe('Very Unhealthy');
    expect(getAqiCategory(301)).toBe('Hazardous');
    expect(getAqiCategory(NaN)).toBe('Moderate');
    expect(getAqiCategory(-5)).toBe('Good');
  });

  it('falls back safely on network offline, HTTP 429/500, and null/empty/malformed JSON', async () => {
    const scenarios = [
      () => Promise.reject(new TypeError('Failed to fetch')),
      () => Promise.resolve({ ok: false, status: 429, json: async () => ({}) }),
      () => Promise.resolve({ ok: false, status: 500, json: async () => ({}) }),
      () => Promise.resolve({ ok: true, json: async () => null }),
      () => Promise.resolve({ ok: true, json: async () => ({}) }),
      () => Promise.resolve({
        ok: true,
        json: async () => ({
          current: {
            temperature_2m: 'not-a-number',
            apparent_temperature: null,
            relative_humidity_2m: undefined,
            direct_radiation: 'bad',
            wind_speed_10m: -50,
            us_aqi: 'nan',
            pm2_5: null,
            pm10: Infinity,
          },
        }),
      }),
      () => Promise.resolve({
        ok: true,
        json: async () => ({
          current: {
            temperature_2m: 900,
            apparent_temperature: 900,
            relative_humidity_2m: 500,
            direct_radiation: 99999,
            wind_speed_10m: 900,
            us_aqi: 99999,
            pm2_5: 9999,
            pm10: 9999,
          },
        }),
      }),
    ];

    let idx = 0;
    for (const responder of scenarios) {
      globalThis.fetch = vi.fn().mockImplementation(responder);
      const res = await fetchLiveEnvironmentalData(22.71 + idx * 0.05, 88.38 + idx * 0.05, 'TestArea');
      idx++;
      expect(Number.isFinite(res.temperature_c)).toBe(true);
      expect(res.temperature_c).toBeGreaterThanOrEqual(-10);
      expect(res.temperature_c).toBeLessThanOrEqual(60);
      expect(Number.isFinite(res.apparent_temperature_c)).toBe(true);
      expect(res.apparent_temperature_c).toBeLessThanOrEqual(75);
      expect(Number.isFinite(res.relative_humidity_pct)).toBe(true);
      expect(res.relative_humidity_pct).toBeGreaterThanOrEqual(0);
      expect(res.relative_humidity_pct).toBeLessThanOrEqual(100);
      expect(Number.isFinite(res.aqi_us)).toBe(true);
      expect(res.aqi_us).toBeGreaterThanOrEqual(0);
      expect(res.aqi_us).toBeLessThanOrEqual(500);
      expect(Number.isFinite(res.ac_load_stress_factor)).toBe(true);
      expect(res.ac_load_stress_factor).toBeGreaterThanOrEqual(1.0);
    }
  });

  it('aborts hung/slow Open-Meteo requests via timeout and returns synthetic fallback', async () => {
    globalThis.fetch = vi.fn().mockImplementation((_url, opts) => {
      return new Promise((_resolve, reject) => {
        if (opts?.signal) {
          opts.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }
      });
    });

    const promise = fetchLiveEnvironmentalData(22.7196, 88.3803, 'Khardaha');
    await vi.advanceTimersByTimeAsync(10000);
    const res = await promise;
    expect(res.is_live).toBe(false);
    expect(Number.isFinite(res.temperature_c)).toBe(true);
  });

  it('caches for 20 seconds, expires after 20s, and deduplicates concurrent requests', async () => {
    let calls = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url) => {
      calls++;
      if (url.includes('forecast')) {
        return {
          ok: true,
          json: async () => ({
            current: {
              temperature_2m: 33.0,
              apparent_temperature: 39.0,
              relative_humidity_2m: 72,
              direct_radiation: 500,
              wind_speed_10m: 8.5,
            },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({ current: { us_aqi: 160, pm2_5: 65, pm10: 90 } }),
      };
    });

    // Concurrent calls should share one in-flight pair of fetches (2 fetch calls total)
    const [r1, r2] = await Promise.all([
      fetchLiveEnvironmentalData(22.72, 88.38, 'Khardaha'),
      fetchLiveEnvironmentalData(22.72, 88.38, 'Khardaha'),
    ]);
    expect(r1.is_live).toBe(true);
    expect(r2.is_live).toBe(true);
    expect(calls).toBe(2);

    // Within 20s: served from cache
    vi.advanceTimersByTime(10000);
    const r3 = await fetchLiveEnvironmentalData(22.72, 88.38, 'Khardaha');
    expect(r3.from_cache).toBe(true);
    expect(calls).toBe(2);

    // Past 20s: cache expires and fetches fresh data
    vi.advanceTimersByTime(11000);
    const r4 = await fetchLiveEnvironmentalData(22.72, 88.38, 'Khardaha');
    expect(r4.from_cache).toBeFalsy();
    expect(calls).toBe(4);
  });

  it('handles NaN and extreme inputs in computeAcStressFactor', () => {
    expect(computeAcStressFactor(NaN, NaN)).toBe(1.0);
    expect(computeAcStressFactor(20, 40)).toBe(1.0);
    expect(computeAcStressFactor(900, 99999)).toBeLessThanOrEqual(2.5);
  });
});
