# BengalGrid AI — Full Security, Quality & Reliability Audit Report (`TEST_REPORT.md`)

> **Application:** BengalGrid AI (Smart Grid Digital Twin for West Bengal)
> **Scope:** Pass 1 (Build, Setup & Security) • Pass 2 (Grid Engine, ML/Python & External Data) • Pass 3 (Frontend Logic, Map/3D, Accessibility, Legal & Stress)
> **Fix-and-Recheck Cycles:** Pass 1 (2 cycles) • Pass 2 (2 cycles) • Pass 3 (3 cycles — capped per audit rules)

---

## 1. Master Summary Table (Passes 1–3)

| Audit Area | Found (C / H / M / L) | Fixed (C / H / M / L) | Remaining (C / H / M / L) | Final Status |
| :--- | :---: | :---: | :---: | :--- |
| **A. Build, Setup & Repo Hygiene** | 0 / 0 / 4 / 2 | 0 / 0 / 4 / 1 | 0 / 0 / 0 / 1 | `vite build` 3.94s, `eslint` 0 err/warn (`HYG-02` dead files left intact) |
| **B. Dependencies (`npm audit`, `pip-audit`)** | 1 / 1 / 0 / 0 | 1 / 1 / 0 / 0 | 0 / 0 / 0 / 0 | `npm audit`: 0 vulns; `pip-audit`: 0 vulns |
| **C. Web & Auth Security (Vite, Headers, Auth, Secrets)** | 0 / 1 / 1 / 1 | 0 / 0 / 1 / 1 | 0 / 1 / 0 / 0 | CSP/headers & `127.0.0.1` binding added; `SEC-06` demo view toggle unauthenticated |
| **D. XSS & Input Injection (React, Leaflet, Streamlit)** | 0 / 2 / 0 / 0 | 0 / 2 / 0 / 0 | 0 / 0 / 0 / 0 | `html.escape` in `app.py` + `escapeHtml` in Leaflet tooltips |
| **E. Python ML, TLS, MQTT & Overpass** | 0 / 5 / 4 / 1 | 0 / 5 / 4 / 0 | 0 / 0 / 0 / 2 | Pickle removed, TLS enabled, MQTT safe defaults; `ML-06` & `HYG-03` remain |
| **F. Grid Engine & Math (`gridEngine.js`)** | 0 / 1 / 1 / 0 | 0 / 1 / 1 / 0 | 0 / 0 / 0 / 0 | 8/8 Vitest tests pass (NaN/Infinity/0°C/IST/SHAP) |
| **G. External Weather & Caching (`liveWeatherService.js`)** | 0 / 1 / 2 / 0 | 0 / 1 / 2 / 0 | 0 / 0 / 0 / 0 | 5/5 Vitest tests pass (timeout, coalescing, 20s cache, UI fallback labels) |
| **H. Frontend Routing, Error Boundaries & DR Widget** | 0 / 1 / 2 / 0 | 0 / 1 / 2 / 0 | 0 / 0 / 0 / 0 | `ErrorBoundary`, 404 route, DR phone validation & pincode reset added |
| **I. Geospatial Map (Leaflet) & 3D (Three.js)** | 0 / 1 / 1 / 0 | 0 / 1 / 1 / 0 | 0 / 0 / 0 / 0 | 50/50 substation bounds verified; WebGL fallback + GPU disposal + ResizeObserver |
| **J. UI, Accessibility & Content/Legal** | 0 / 0 / 1 / 1 | 0 / 0 / 1 / 1 | 0 / 0 / 0 / 0 | 4 viewports pass (`<=2px` overflow), disclaimers/ARIA labels verified |
| **K. Automated Stress & Load Reliability** | 0 / 0 / 1 / 0 | 0 / 0 / 0 / 0 | 0 / 0 / 1 / 0 | Streamlit 20 concurrent requests `200`; `STR-01` rapid 115-switch stress test hit 90s timeout |
| **MASTER TOTAL** | **1 / 13 / 17 / 5** | **1 / 12 / 16 / 3** | **0 / 1 / 1 / 3** | **0 Critical, 1 High (by design), 1 Medium, 3 Low remaining** |

---

## 2. Complete Findings & Fix Log (Sorted Critical → Low)

### Critical

- **`SEC-01` (Critical — Fixed) — Vulnerable `vite` (`<=6.4.5`) & `esbuild` (`<=0.24.2`) + Network-Exposed Dev Server**
  - **File & Line:** `package.json:26`, `vite.config.js:9`
  - **Explanation:** `npm audit` flagged `vite <=6.4.5` (`GHSA-p4f5-76q4-ffq7`: network-exposed dev server RCE) and `esbuild <=0.24.2` (`GHSA-67mh-4wv8-2f99`), compounded by `host: true` exposing `0.0.0.0:3000`.
  - **Original Proof:** `npm.cmd audit`: `5 vulnerabilities (3 moderate, 1 high, 1 critical)`; Vite log: `Network: http://192.168.237.124:3000/`.
  - **Fix Applied:** Upgraded `vite` (`^8.4.4`), `@vitejs/plugin-react` (`^6.3.1`), ran `npm.cmd audit fix`, and bound `server.host` / `preview.host` to `'127.0.0.1'`.
  - **Post-Fix Proof:** `npm.cmd audit` -> `found 0 vulnerabilities` (`NPM_AUDIT_EXIT:0`); Vite binds `http://127.0.0.1:3000/`.

---

### High

- **`SEC-02` (High — Fixed) — Unescaped User Input in Streamlit `unsafe_allow_html=True` (XSS)**
  - **File & Line:** `app.py:429-444` (plus `313-327`, `391-395`)
  - **Original Proof:** `user_phone` from `st.text_input` interpolated raw into `st.markdown(..., unsafe_allow_html=True)`.
  - **Fix Applied:** Added `html.escape(...)` around `user_phone`, `headline`, `subtitle`, `safe_until`, and `item`, and capped `max_chars=20`.
  - **Post-Fix Proof:** Streamlit serves `HTTP 200` on `127.0.0.1:8501` with escaped HTML output.

- **`SEC-03` (High — Fixed) — Unescaped HTML Interpolation in Leaflet Tooltips**
  - **File & Line:** `src/components/TopographicalGridMap.jsx:162-206`
  - **Original Proof:** Template literal interpolated `node.name`, `node.area`, `node.operator`, etc. unescaped into `marker.bindTooltip(...)`.
  - **Fix Applied:** Added `escapeHtml()` helper (`TopographicalGridMap.jsx:10-17`) and escaped all dynamic tooltip values.
  - **Post-Fix Proof:** `eslint` passes (`0` errors) and Playwright renders 50 markers cleanly.

- **`SEC-04` (High — Fixed) — Disabled TLS Certificate & Hostname Verification in Grid-India Connector**
  - **File & Line:** `src/posoco_loader.py:43-44, 90, 108`
  - **Original Proof:** `ctx.check_hostname = False`, `ctx.verify_mode = ssl.CERT_NONE`, `verify=False`.
  - **Fix Applied:** Enabled `ctx.check_hostname = True`, `ctx.verify_mode = ssl.CERT_REQUIRED`, and removed `verify=False`.
  - **Post-Fix Proof:** Standalone `posoco_loader.py` succeeded over verified HTTPS (`Peak Met = 13570.0 MW`), and `pytest` passes.

- **`SEC-05` (High — Fixed) — Unsafe `pickle.load()` Deserialization in ML Engine**
  - **File & Line:** `src/model_trainer.py:11, 225-226, 277-278`
  - **Original Proof:** Bandit `B301` Medium: `self.explainer = pickle.load(f)`.
  - **Fix Applied:** Removed `pickle` completely; `shap.TreeExplainer` is reconstructed directly from `xgboost_thermal_model.json`.
  - **Post-Fix Proof:** Bandit `B301`/`B403` cleared (`0` Medium/High); `pytest` & `model_trainer.py` pass (`MODEL_OK: 99.5`).

- **`SEC-06` (High — Remaining by design for public demo; network binding mitigated) — Unauthenticated SCADA Operator Console**
  - **File & Line:** `src/App.jsx:55, 224-225`, `src/components/Sidebar.jsx:71-86`, `app.py:198-202`
  - **Original Proof:** Operator Console is accessed via a client-side view switch (`setViewMode('operator')`) or Streamlit `st.radio`; Streamlit previously bound `:::8501`.
  - **Fix Applied / Remaining:** Added `.streamlit/config.toml` binding Streamlit to `127.0.0.1:8501` (`enableCORS = false`, `enableXsrfProtection = true`). Client-side view switch remains unauthenticated for the simulated demo; real server-side RBAC + mTLS must be added before enabling `LiveSCADATelemetryProvider`.

- **`SEC-07` (High — Fixed) — Plaintext Public MQTT Broker (`broker.hivemq.com:1883`) & Unvalidated Payloads**
  - **File & Line:** `src/mqtt_streamer.py:29-31, 218-232, 275`
  - **Original Proof:** Connected by default over plaintext port `1883` to a public broker and trusted arbitrary JSON payloads in `on_message`.
  - **Fix Applied:** Defaulted `enable_mqtt=False` (local simulation), switched default port to `8883` + `client.tls_set()`, added optional `BENGALGRID_MQTT_USER`/`PASS`, added `MAX_PAYLOAD_BYTES = 8192`, `VALID_SUBSTATION_IDS` allowlist, and numeric bounds checks.
  - **Post-Fix Proof:** `SmartGridTelemetryStreamer()` smoke check & `pytest` pass (`MQTT_OK: 50 enable_mqtt: False use_tls: True port: 8883`).

- **`SEC-08` (High — Fixed) — Vulnerable Python & npm Dependencies**
  - **Original Proof:** `pip-audit`: `55 known vulnerabilities in 4 packages`; `npm audit`: `5 vulnerabilities`.
  - **Fix Applied:** Upgraded `pip` (`26.3.1`), `certifi` (`2026.11.20`), `pillow` (`13.0.0`), `urllib3` (`2.8.1`) and ran `npm.cmd audit fix` + Vite upgrade.
  - **Post-Fix Proof:** `pip-audit` (`0` vulnerabilities), `pip check` (`No broken requirements found`), `npm.cmd audit` (`0` vulnerabilities).

- **`ENG-01` (High — Fixed) — `NaN`/Crash Propagation in `gridEngine.js` on Null/Zero/Garbage Inputs**
  - **File & Line:** `src/services/gridEngine.js:69-83, 167-245`
  - **Original Proof:** `Vitest`: `TypeError: Cannot read properties of null (reading 'load_percentage')`, `0°C` overwritten with `29.5°C`, `NaN` propagation on fuzz inputs.
  - **Fix Applied:** Added `finiteOr()`, `clamp()`, `getValidDate()`, safe area/capacity/voltage defaults, and oil/risk clamping (`[8, 95]`).
  - **Post-Fix Proof:** `gridEngine.test.js` 8/8 passed.

- **`NET-01` (High — Fixed) — Missing `fetch` Timeout & Crash/NaN on Malformed/Absurd Weather JSON**
  - **File & Line:** `src/services/liveWeatherService.js:42-143`
  - **Original Proof:** `Vitest`: `TestTimeoutError: Test timed out in 5000ms`; `computeAcStressFactor(NaN, NaN) -> NaN`; `null` JSON crashed.
  - **Fix Applied:** Added `AbortController` (`6000ms`), JSON root/field validation, and `finiteOr`/`clamp` bounds.
  - **Post-Fix Proof:** `liveWeatherService.test.js` 5/5 passed.

- **`ML-01` (High — Fixed) — Train/Predict `voltage_drop_pct` Formula Mismatch, Missing Metrics, & SHAP Label**
  - **File & Line:** `src/model_trainer.py:86, 171-175, 234-375`
  - **Original Proof:** `Pytest`: `TypeError` on `None` input; missing `training_metrics`; `voltage_drop_pct` inverted in `predict_risk`; `44.1°C` heat index labeled `(keeping grid safe)`.
  - **Fix Applied:** Unified `(load_pct / 100.0 - 0.5) * 5.0`, added `_safe_float`/`_safe_int`, chronological sorting on real CSVs, validation metrics (`accuracy`, `precision`, `recall`, `f1`, `roc_auc`, `brier_score`), 1D/2D/3D/list SHAP normalization, and refined heat-index attribution text.
  - **Post-Fix Proof:** `pytest` 8/8 passed.

- **`ML-02` (High — Fixed) — `app.py` `st.session_data` Typo & Uncached Rerun Calls**
  - **File & Line:** `app.py:208, 689, 745`
  - **Original Proof:** `app.py:689` wrote `st.session_data = dispatch_res`; Open-Meteo & POSOCO loaded uncached every rerun.
  - **Fix Applied:** Changed to `st.session_state["last_dispatch"]` and added `@st.cache_data(ttl=30)` / `@st.cache_data(ttl=300)`.
  - **Post-Fix Proof:** `test_app_py_caching_and_session_state_integrity` passed; Streamlit concurrent 20-request check returned 20/20 `HTTP 200`.

- **`UI-01` (High — Fixed) — Missing React Error Boundaries & Unhandled WebGL Context Failure**
  - **File & Line:** `src/App.jsx`, `src/components/3d/CitizenTransformer3D.jsx`, `src/components/3d/Substation3DScene.jsx`, `src/components/OperatorConsole.jsx`
  - **Original Proof:** Playwright Test #5 failed (`3D WebGL Renderer Unavailable` absent; unguarded `new THREE.WebGLRenderer` threw when WebGL returned `null`).
  - **Fix Applied:** Created `src/components/ErrorBoundary.jsx` wrapping lazy views & 3D scenes; wrapped `new THREE.WebGLRenderer` in `try/catch` with `webglcontextlost`/`webglcontextrestored` handlers and graceful fallback UI.
  - **Post-Fix Proof:** Playwright Test #5 (`survives WebGL context creation failure gracefully without blanking the app`) passed (`5.9s`, `pageErrors: []`).

- **`UI-02` (High — Fixed) — GPU/WebGL Geometry & Material Leaks on Unmount/Mode Switch**
  - **File & Line:** `src/components/3d/CitizenTransformer3D.jsx:228-234`, `src/components/3d/Substation3DScene.jsx:211-218, 645-698`
  - **Fix Applied:** Added `scene.traverse` disposal of all `geometry` & `material` objects on unmount, disposed replaced materials in `updateMaterialModes`, and restored `0x021b4d` background in `physical` mode.
  - **Post-Fix Proof:** Playwright Test #4 (`3D scan modes`) and `eslint`/`build` passed cleanly.

---

### Medium

- **`BLD-01` (Medium — Fixed):** Missing `requirements.txt` -> created `requirements.txt`, updated `README.md`; `pip install -r requirements.txt` exited `0`.
- **`BLD-02` (Medium — Fixed in `.gitignore`):** Added `dist/`, `data_for_model/*.pkl`, `.env*`, and `node_modules/` to `.gitignore` *(note: `node_modules` and `dist` remain tracked in the existing git index until untracked with `git rm --cached`)*.
- **`BLD-03` (Medium — Fixed):** Fixed `manualChunks(id)` in `vite.config.js` (`vendor-react` `132.65 kB`, `OperatorConsole` `65.34 kB`, `vendor-recharts` `375.83 kB`) and lazy-loaded `CitizenTransformer3D`.
- **`SEC-09` (Medium — Fixed):** Added `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` in `vite.config.js`, moved inline theme script to `public/theme-init.js`, and added strict CSP `<meta>` in `index.html`.
- **`SEC-10` (Medium — Fixed):** Added 2 MB cap & West Bengal coordinate bounds in `src/geo_substations.py`, and URL scheme validation in `run.py` (Bandit `B310` cleared).
- **`BLD-04` (Medium — Fixed):** Hardened `run.py` (port-3000 check, `node_modules` check, `shutil.which`) and `start_app.bat`; documented `npm.cmd` in `README.md`.
- **`ENG-02` (Medium — Fixed):** Anchored `gridEngine.js` diurnal & 72h POSOCO timestamps to IST (`UTC+05:30`) and added `shap_base_value`.
- **`NET-02` (Medium — Fixed):** Added `inFlightRequests` coalescing in `liveWeatherService.js` and aligned `getAqiCategory` strings with Python.
- **`NET-03` (Medium — Fixed):** Set `DEFAULT_ENV_DATA.is_live = false` and updated fallback badges in `App.jsx` & `Sidebar.jsx`.
- **`ML-03` (Medium — Fixed):** Guarded zero/over-100% curtailment and added 60s idempotency in `src/demand_response.py`.
- **`ML-04` (Medium — Fixed):** Handled empty/bad/duplicate CSVs in `src/posoco_loader.py` (`format="mixed"`, `0` warnings).
- **`ML-05` (Medium — Fixed):** Clamped `compute_ac_stress_factor` to `[1.0, 2.5]` in `src/weather_aqi.py`.
- **`UI-03` (Medium — Fixed):** Added `404 — Page Not Found` route handling in `src/App.jsx`, removed `TODO` comments and inaccurate Pincode-storage claim in `PrivacyPolicy.jsx`/`TermsAndConditions.jsx`.
- **`UI-04` (Medium — Fixed):** Added `ResizeObserver` (`map.invalidateSize()`), empty-filter message, aligned risk legend, and higher-contrast legend label in `TopographicalGridMap.jsx`.
- **`UI-05` (Medium — Fixed):** Added `pincode` reset effect and 10-digit mobile validation in `DemandResponseWidget.jsx`.
- **`STR-01` (Medium — Remaining):** Playwright 115-switch rapid stress test (`e2e.spec.js:238`) timed out at `90000ms` during `themeBtn.click()` while `OperatorConsole` was active (`themeBtn` change triggers `TopographicalGridMap` `useEffect` tearing down and recreating all 50 Leaflet `L.divIcon` markers + CartoDB tile URL swaps alongside Recharts SVG re-renders under headless SwiftShader).

---

### Low

- **`HYG-01` (Low — Fixed):** Fixed ESLint `no-useless-assignment` (`gridEngine.js:200`), object-injection warnings (`CitizenReadiness.jsx`, `Substation3DScene.jsx`), and unused imports (`0` errors, `0` warnings).
- **`HYG-04` (Low — Verified Clean):** `localStorage` stores only `'bengalgrid_theme'`; zero hardcoded secrets found.
- **`UI-06` (Low — Fixed):** Added `aria-label` / `htmlFor` on selects, `role="region"` on map/3D viewports, and `role="img"` + `aria-label` on Recharts charts.
- **`HYG-02` (Low — Remaining, by design):** Unused components (`Substation3DPreview.jsx`, `SubstationIsometricNode.jsx`, `SubstationPopupModal.jsx`) and duplicate `data/` vs `data_for_model/` artifacts kept intact.
- **`HYG-03` (Low — Remaining):** 13 Bandit Low warnings (`B311` `random` in simulation data generators, `B404` `import subprocess` in `run.py`).
- **`ML-06` (Low — Remaining, architecture difference):** JS `predictRisk` linear heuristic (`8–95%`) diverges from Python `XGBClassifier` (`0–100%`) on elevated/critical cases.

---

## 3. Complete List of Tests Written, Final Results & Coverage

### Test Files Created
1. **`src/__tests__/gridEngine.test.js`** (8 Vitest tests — fuzzing, `0°C` preservation, oil temp bounds, `predictRisk` clamping `[8, 95]`, SHAP sum, deterministic jitter, 72h POSOCO curve, IST timezone rollover, JS parity benchmark).
2. **`src/__tests__/liveWeatherService.test.js`** (5 Vitest tests — AQI exact boundaries, offline/429/500/null/garbage/900°C fallback, `AbortController` timeout, 20s cache expiry + concurrent deduplication, `computeAcStressFactor` bounds).
3. **`src/__tests__/substationsData.test.js`** (2 Vitest tests — all 50 substations `WB_SS_01..50` uniqueness, metadata completeness, strict West Bengal coordinates, and 10 `PINCODE_OPTIONS` mapping).
4. **`src/__tests__/e2e.spec.js`** (7 Playwright E2E tests — Citizen Portal + pincode + DR validation/reset, theme + `QuotaExceededError`, `/privacy` + `/terms` + back + 404, Leaflet 50 markers + filters + tile block + 3D modes, WebGL failure fallback, mid-request abort + 4 responsive viewports + keyboard focus, 115-switch stress test).
5. **`tests/test_python_suite.py`** (8 Pytest tests — hours `0–23` + midnight rollover, training metrics + corrupted model recovery, `None`/`NaN`/batch SHAP shapes, chronological CSV sorting, DR bounds + idempotency, empty/bad/duplicate POSOCO CSVs, weather/geo/MQTT modules, `app.py` caching + `session_state` integrity).

### Final Pass/Fail Summary (Verified After Final Edits)
- **ESLint (`npm.cmd run lint`):** **0 errors, 0 warnings** (`LINT_EXIT:0`).
- **Vitest (`npm.cmd test`):** **3/3 files, 15/15 tests passed** (`1.09s`, `VITEST_EXIT:0`).
- **Vite Build (`npm.cmd run build`):** **Passed** (`3.94s`, `BUILD_EXIT:0`).
- **Pytest + Coverage (`pytest -v --cov=src --cov-report=term-missing tests/`):** **8/8 passed, 0 warnings** (`38.28s`, `PYTEST_EXIT:0`; **55% total `src/` coverage**: `demand_response.py` 82%, `model_trainer.py` 82%, `weather_aqi.py` 48%, `posoco_loader.py` 45%, `mqtt_streamer.py` 44%, `geo_substations.py` 29%).
- **Streamlit Concurrent Load Check:** **20/20 `HTTP 200`** across 10 concurrent worker threads (`/_stcore/health`).
- **Playwright (`npx.cmd playwright test`):** **6/7 passed** (Tests #1–#6 passed in `5.9s–24.3s`; Test #7 stress test timed out at `90s` — see `STR-01`).
- **Server Cleanup:** Both Vite and Streamlit terminated cleanly (`LEFTOVER_SOCKETS:` empty).

---

## 4. Things Not Tested / Unconfirmed & Why

- **Lighthouse Performance/Accessibility/SEO CLI Score:** `lighthouse` CLI is not installed globally in this environment -> **Unconfirmed** (covered partially via Playwright responsive overflow, keyboard `Tab`, and ARIA checks).
- **Cross-Browser Matrix (Firefox, Safari, Edge):** Only Chromium (system Chrome channel) was automated via Playwright; **Firefox, Safari, and Edge require manual verification**.
- **Stress Test Heap Delta (`STRESS_HEAP_MB`):** Exact start-vs-end JS heap difference was not printed because Test #7 timed out at 90s before the post-loop heap measurement line.
- **Live Authenticated MQTT TLS (`8883`) & Desktop `run.py` Interactive Browser Pop-up:** Not executed live without external broker credentials / interactive desktop UI session.

---

## 5. Remaining Open Issues (Plain English)

1. **`STR-01` (Medium) — Slow Rapid Theme Toggling on the Operator Map:** Switching light/dark mode repeatedly while the Operator Map is open recreates all 50 Leaflet marker DOM elements every time, causing the 115-switch stress test to exceed its 90-second timeout under headless software rendering. Updating marker styles/classes without recreating all 50 markers would make theme switching instantaneous.
2. **`SEC-06` (High, by design for demo) — No Login on Operator Console:** Anyone opening the React or Streamlit app can switch to the Operator Console tab. Both apps are now bound to `127.0.0.1` locally, and server-side authentication + mTLS must be added before connecting real utility SCADA endpoints.
3. **`ML-06` (Low) — Risk Score Difference Between JS and Python:** The browser uses a linear formula (`8%–95%`) while Python uses a trained XGBoost model (`0%–99.9%`), so elevated/critical test cases show higher risk percentages in Streamlit than in React.
4. **`HYG-02` / `HYG-03` (Low) — Unused Reference Files & Bandit Info Warnings:** Three unused `Substation*` components and duplicate model files in `data/` vs `data_for_model/` remain intact, and Bandit reports 13 Low warnings on non-cryptographic `random` simulation calls and `subprocess` in `run.py`.
