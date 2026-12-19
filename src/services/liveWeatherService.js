/**
 * Open-Meteo Live Atmospheric & Air Quality API Connector
 * Fetches real-time, live weather and air quality telemetry for West Bengal localities.
 * APIs used:
 * - Weather: https://api.open-meteo.com/v1/forecast
 * - Air Quality: https://air-quality-api.open-meteo.com/v1/air-quality
 */

const OPEN_METEO_WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const OPEN_METEO_AQI_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

// Simple in-memory cache (20s TTL) + in-flight request deduplication
const cache = new Map();
const inFlightRequests = new Map();
const CACHE_TTL_MS = 20000;
const FETCH_TIMEOUT_MS = 6000;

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

export function __clearWeatherCacheForTests() {
  cache.clear();
  inFlightRequests.clear();
}

export function getAqiCategory(usAqi) {
  const safeAqi = finiteOr(usAqi, 100);
  if (safeAqi <= 50) return "Good";
  if (safeAqi <= 100) return "Moderate";
  if (safeAqi <= 150) return "Unhealthy for Sensitive Groups";
  if (safeAqi <= 200) return "Unhealthy";
  if (safeAqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}

export function computeAcStressFactor(apparentTemp, usAqi) {
  const safeAppTemp = clamp(finiteOr(apparentTemp, 28.0), -20, 75);
  const safeAqi = clamp(finiteOr(usAqi, 50), 0, 500);

  // Baseline multiplier: 1.0 at 28°C
  const tempStress = Math.max(0, (safeAppTemp - 28.0) * 0.035);

  // AQI stress: above 150, closed-room AC continuous duty factor increases
  let aqiStress = 0;
  if (safeAqi > 150) {
    aqiStress = Math.min(0.35, (safeAqi - 150) * 0.002);
  }

  const totalFactor = Math.round((1.0 + tempStress + aqiStress) * 100) / 100;
  return clamp(totalFactor, 1.0, 2.5);
}

function buildFallbackPayload(lat, lon, areaName) {
  const currentHour = new Date().getHours();
  const diurnalOffset = Math.sin(((currentHour - 8) / 24) * Math.PI * 2);
  const fallbackTemp = Math.round((32.0 + diurnalOffset * 4.0) * 10) / 10;
  const fallbackApparent = Math.round((fallbackTemp + 7.5 + diurnalOffset * 1.5) * 10) / 10;
  const fallbackHumidity = Math.round(75 - diurnalOffset * 10);
  const fallbackAqi = Math.round(155 + Math.sin(currentHour) * 15);

  return {
    temperature_c: fallbackTemp,
    apparent_temperature_c: fallbackApparent,
    relative_humidity_pct: fallbackHumidity,
    direct_radiation_wm2: 480,
    wind_speed_kmh: 4.5,
    pm2_5: 64.2,
    pm10: 71.0,
    aqi_us: fallbackAqi,
    aqi_category: getAqiCategory(fallbackAqi),
    ac_load_stress_factor: computeAcStressFactor(fallbackApparent, fallbackAqi),
    is_live: false,
    source: "Open-Meteo Synthetic Physics Fallback",
    lat,
    lon,
    area: areaName,
    latency_ms: 0,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    api_timestamp: new Date().toISOString()
  };
}

/**
 * Fetch live weather and air quality for exact coordinates
 */
export async function fetchLiveEnvironmentalData(lat = 22.7196, lon = 88.3803, areaName = "Khardaha") {
  const safeLat = clamp(finiteOr(lat, 22.7196), -90, 90);
  const safeLon = clamp(finiteOr(lon, 88.3803), -180, 180);
  const safeArea = typeof areaName === 'string' && areaName ? areaName : 'Khardaha';

  const cacheKey = `${safeLat.toFixed(3)}_${safeLon.toFixed(3)}`;
  const now = Date.now();

  if (cache.has(cacheKey)) {
    const cached = cache.get(cacheKey);
    if (now - cached.timestamp < CACHE_TTL_MS) {
      return { ...cached.data, from_cache: true };
    }
    cache.delete(cacheKey);
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const requestPromise = (async () => {
    const startTime = performance.now();
    const controller = new globalThis.AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    const weatherUrl = `${OPEN_METEO_WEATHER_URL}?latitude=${safeLat}&longitude=${safeLon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,direct_radiation,wind_speed_10m&timezone=Asia/Kolkata`;
    const aqiUrl = `${OPEN_METEO_AQI_URL}?latitude=${safeLat}&longitude=${safeLon}&current=pm10,pm2_5,us_aqi,european_aqi&timezone=Asia/Kolkata`;

    try {
      const [weatherRes, aqiRes] = await Promise.all([
        fetch(weatherUrl, { headers: { 'Accept': 'application/json' }, signal: controller.signal }),
        fetch(aqiUrl, { headers: { 'Accept': 'application/json' }, signal: controller.signal })
      ]);

      if (!weatherRes.ok || !aqiRes.ok) {
        throw new Error(`Open-Meteo HTTP error: weather ${weatherRes.status}, aqi ${aqiRes.status}`);
      }

      const weatherJson = await weatherRes.json();
      const aqiJson = await aqiRes.json();

      if (!weatherJson || typeof weatherJson !== 'object' || !aqiJson || typeof aqiJson !== 'object') {
        throw new Error("Open-Meteo returned invalid JSON root payload");
      }

      const currWeather = weatherJson.current && typeof weatherJson.current === 'object' ? weatherJson.current : {};
      const currAqi = aqiJson.current && typeof aqiJson.current === 'object' ? aqiJson.current : {};

      const tempC = clamp(finiteOr(currWeather.temperature_2m, 31.8), -10, 60);
      const apparentTempC = clamp(finiteOr(currWeather.apparent_temperature, 40.5), -10, 75);
      const humidity = clamp(finiteOr(currWeather.relative_humidity_2m, 74), 0, 100);
      const radiation = clamp(finiteOr(currWeather.direct_radiation, 485), 0, 1500);
      const windSpeed = clamp(finiteOr(currWeather.wind_speed_10m, 2.6), 0, 250);

      const usAqi = Math.round(clamp(finiteOr(currAqi.us_aqi, 154), 0, 500));
      const pm25 = clamp(finiteOr(currAqi.pm2_5, 61.9), 0, 1000);
      const pm10 = clamp(finiteOr(currAqi.pm10, 63.3), 0, 1500);

      const acFactor = computeAcStressFactor(apparentTempC, usAqi);
      const latencyMs = Math.max(0, Math.round(performance.now() - startTime));
      const formattedTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      const liveData = {
        temperature_c: Math.round(tempC * 10) / 10,
        apparent_temperature_c: Math.round(apparentTempC * 10) / 10,
        relative_humidity_pct: Math.round(humidity),
        direct_radiation_wm2: Math.round(radiation),
        wind_speed_kmh: Math.round(windSpeed * 10) / 10,
        pm2_5: Math.round(pm25 * 10) / 10,
        pm10: Math.round(pm10 * 10) / 10,
        aqi_us: usAqi,
        aqi_category: getAqiCategory(usAqi),
        ac_load_stress_factor: acFactor,
        is_live: true,
        source: "Open-Meteo Live API",
        lat: safeLat,
        lon: safeLon,
        area: safeArea,
        latency_ms: latencyMs,
        timestamp: formattedTime,
        api_timestamp: typeof currWeather.time === 'string' ? currWeather.time : new Date().toISOString()
      };

      cache.set(cacheKey, { timestamp: Date.now(), data: liveData });
      return liveData;
    } catch (err) {
      console.warn("Live Open-Meteo fetch failed, using realistic fallback:", err);
      return buildFallbackPayload(safeLat, safeLon, safeArea);
    } finally {
      clearTimeout(timeoutId);
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}
