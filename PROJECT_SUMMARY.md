# BengalGrid AI — Complete Project Summary

**BengalGrid AI** is an experimental **Smart Grid Digital Twin** web application for West Bengal (focused on **Khardaha, Barrackpore, Salt Lake, Greater Kolkata, and Howrah**). It pairs live atmospheric & air quality telemetry with IEEE Std C57.91 transformer thermal modeling, 4-hour outage risk forecasting, interactive 3D WebGL substation twins, geospatial SCADA monitoring, and voluntary Demand Response (DR) workflows.

> **Disclaimer:** Educational & research demonstration only. Not affiliated with WBSEDCL, CESC, or WBSETCL. Grid telemetry, SMS dispatches, and rupee rebates are simulated.

---

## 1. Dual-App Architecture

The repository contains two frontends sharing the same domain concepts:

1. **Primary React + Vite Web App** (`http://localhost:3000`)
   - Built with **React 18**, **Vite 5**, **Tailwind CSS 3**, **Three.js**, **Leaflet**, **Recharts**, and **Lucide React**.
   - Entry points: [`index.html`](index.html), [`src/main.jsx`](src/main.jsx), [`src/App.jsx`](src/App.jsx).
   - Launchers: [`run.py`](run.py) (auto-starts Vite and opens the browser) or [`start_app.bat`](start_app.bat), or `npm run dev`.

2. **Companion Python / Streamlit App** (`http://localhost:8501`)
   - Built with **Streamlit**, **Plotly**, **PyDeck**, **Pandas**, **NumPy**, **XGBoost**, and **SHAP** in [`app.py`](app.py) and [`src/`](src/) Python modules.

---

## 2. Core Features & User Views

### A. Citizen Outage Readiness View (`viewMode === 'citizen'`)
- **Locality & Pincode Selection**: Select from 10 curated West Bengal localities (`700117` Khardaha default, Rahara, Barrackpore, Sodepur, Belgharia, Salt Lake Sec V, BBD Bagh, Ballygunge, New Alipore, Howrah) in [`src/App.jsx`](src/App.jsx).
- **Status Banner & Safe Window**: Displays grid status (`NORMAL`, `ELEVATED`, `CRITICAL`), risk severity, and an estimated stable hours countdown in [`src/components/StatusBanner.jsx`](src/components/StatusBanner.jsx).
- **4 SCADA Telemetry Cards**: Live feeder load ratio, transformer oil temperature, 4-hour outage probability, and active power / power factor in [`src/components/TelemetryCards.jsx`](src/components/TelemetryCards.jsx).
- **3D Neighborhood Distribution Transformer**: Interactive Three.js WebGL transformer with `Thermal IR` and `Physical` scan modes in [`src/components/3d/CitizenTransformer3D.jsx`](src/components/3d/CitizenTransformer3D.jsx).
- **AI Risk Explainability**: Plain-language SHAP-style attribution breakdown of weather vs. electrical stress in [`src/components/ExplainabilityCard.jsx`](src/components/ExplainabilityCard.jsx).
- **Citizen Preparedness Checklist**: 3-item interactive household readiness tracker (`0/3` to `3/3`) in [`src/components/CitizenReadiness.jsx`](src/components/CitizenReadiness.jsx).
- **Voluntary Demand Response (DR) Relief**: Tier selection and simulated SMS micro-rebate opt-in in [`src/components/DemandResponseWidget.jsx`](src/components/DemandResponseWidget.jsx).

### B. SCADA Operator Digital Twin Console (`viewMode === 'operator'`)
Lazy-loaded via [`src/components/OperatorConsole.jsx`](src/components/OperatorConsole.jsx):
- **50-Substation Geospatial Map**: Interactive Leaflet map (CartoDB Voyager / Dark Matter tiles) with status filters (`CRITICAL`, `ELEVATED`, `NORMAL`), substation popups, and quick actions in [`src/components/TopographicalGridMap.jsx`](src/components/TopographicalGridMap.jsx).
- **5 Operator Console Tabs**:
  1. **Pre-Emptive Demand Response Console**: Stage and dispatch simulated DR load curtailment.
  2. **Simulated SCADA Telemetry Stream (50 SS Demo)**: Live tabular feed across all 50 substations.
  3. **POSOCO State Load Calibration**: 72-hour West Bengal state, WBSEDCL, and CESC load, grid frequency, and heat index charts (`Recharts`).
  4. **Deep SHAP Diagnostic Waterfall**: Feature impact bar chart explaining thermal overload risk drivers.
  5. **3D Substation Digital Twin**: Full Three.js substation yard with `Physical`, `Thermal`, and `EMF` particle modes in [`src/components/3d/Substation3DScene.jsx`](src/components/3d/Substation3DScene.jsx).

### C. Persistent Sidebar, Theme & Legal Routes
- **Sidebar** ([`src/components/Sidebar.jsx`](src/components/Sidebar.jsx)): Portal view switcher, live Open-Meteo temperature/heat index/humidity/AQI metrics, `Cooling Load Factor`, manual telemetry refresh, and theme toggle.
- **Light / Dark Ocean Theme**: Class-based Tailwind dark mode (`darkMode: 'class'`) with `localStorage` persistence (`bengalgrid_theme`) across UI, Leaflet tiles, Recharts, and Three.js scenes.
- **Legal Pages**: In-app routing for `/privacy` ([`src/components/PrivacyPolicy.jsx`](src/components/PrivacyPolicy.jsx)) and `/terms` ([`src/components/TermsAndConditions.jsx`](src/components/TermsAndConditions.jsx)), linked from [`src/components/Footer.jsx`](src/components/Footer.jsx).

---

## 3. Data, Simulation & ML Pipeline

### Frontend JavaScript Services
- [`src/data/substationsData.js`](src/data/substationsData.js): Metadata for **50 West Bengal substations** (`WB_SS_01`–`WB_SS_50` across WBSEDCL, WBSETCL, and CESC), 10 `PINCODE_OPTIONS`, and `DEFAULT_ENV_DATA`.
- [`src/services/liveWeatherService.js`](src/services/liveWeatherService.js): Fetches live weather & air quality from **Open-Meteo** (`api.open-meteo.com` & `air-quality-api.open-meteo.com`) with 20s in-memory caching, AQI categorization (`getAqiCategory`), `computeAcStressFactor`, and diurnal synthetic fallback; auto-polled every 30s in `App.jsx`.
- [`src/services/gridEngine.js`](src/services/gridEngine.js):
  - `TelemetryProvider` / `SimulatedTelemetryProvider` / `LiveSCADATelemetryProvider` (stub for future utility MQTT/mTLS SCADA integration).
  - Computes feeder load (diurnal curve + locality multiplier + AC stress + deterministic jitter), power factor, active/apparent/reactive power, and **IEEE Std C57.91** transformer oil temperature rise ($\Delta T = 40 \cdot (\text{load\_ratio})^{1.6}$), ticked every 5s.
  - `predictRisk`: Calculates 4-hour outage risk % (`8–95%`), safe window hours, status, plain-language attributions, and SHAP waterfall values.
  - `generatePosocoDataset`: Generates 72-hour West Bengal / WBSEDCL / CESC diurnal demand and frequency curves.

### Python Companion Modules (`src/`)
- [`src/geo_substations.py`](src/geo_substations.py): Substation geospatial registry and Overpass Turbo connector.
- [`src/weather_aqi.py`](src/weather_aqi.py): Open-Meteo weather & AQI fetcher and AC stress calculator.
- [`src/posoco_loader.py`](src/posoco_loader.py): POSOCO / Grid-India West Bengal load dataset generator & loader.
- [`src/mqtt_streamer.py`](src/mqtt_streamer.py): Telemetry provider abstraction & smart meter/SCADA simulator (`SmartGridTelemetryStreamer`).
- [`src/model_trainer.py`](src/model_trainer.py): `ThermalOverloadPredictor` using XGBoost + SHAP for 4-hour thermal overload forecasting.
- [`src/demand_response.py`](src/demand_response.py): `DemandResponseEngine` for automated pre-emptive load curtailment simulation.
