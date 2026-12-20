import { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import {
  Search,
  AlertTriangle,
  Sun,
  Moon,
  PanelLeftOpen,
  PanelLeftClose,
  Zap,
  Lock
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import StatusBanner from './components/StatusBanner';
import TelemetryCards from './components/TelemetryCards';
import CitizenReadiness from './components/CitizenReadiness';
import ExplainabilityCard from './components/ExplainabilityCard';
import DemandResponseWidget from './components/DemandResponseWidget';
import Footer from './components/Footer';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsAndConditions from './components/TermsAndConditions';
import ErrorBoundary from './components/ErrorBoundary';
import OperatorLoginGate from './components/OperatorLoginGate';

// Code-split heavy 3D and Operator views to keep initial Citizen Portal load lightweight
const CitizenTransformer3D = lazy(() => import('./components/3d/CitizenTransformer3D'));
const OperatorConsole = lazy(() => import('./components/OperatorConsole'));

function OperatorConsoleSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between pb-2">
        <div className="h-8 bg-[#ade8f4]/70 dark:bg-[#023e8a]/60 rounded-xl w-72"></div>
        <div className="h-8 bg-[#ade8f4]/70 dark:bg-[#023e8a]/60 rounded-xl w-36"></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-28 bg-white dark:bg-[#041247] rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-sm"></div>
        <div className="h-28 bg-white dark:bg-[#041247] rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-sm"></div>
        <div className="h-28 bg-white dark:bg-[#041247] rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-sm"></div>
      </div>
      <div className="h-[520px] bg-white dark:bg-[#041247] rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-sm flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#90e0ef] dark:border-[#023e8a] border-t-[#0077b6] dark:border-t-[#48cae4] animate-spin"></div>
        <span className="text-xs font-medium text-[#023e8a] dark:text-[#90e0ef] tracking-wide uppercase">Loading SCADA Geospatial Engine...</span>
      </div>
    </div>
  );
}

import { CURATED_SUBSTATIONS, PINCODE_OPTIONS, DEFAULT_ENV_DATA } from './data/substationsData';
import { generateSubstationTelemetry, predictRisk } from './services/gridEngine';
import { fetchLiveEnvironmentalData } from './services/liveWeatherService';

export default function App() {
  const [viewMode, setViewMode] = useState('citizen'); // 'citizen' or 'operator'
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [operatorSession, setOperatorSession] = useState(null); // Ephemeral in-memory only; never persisted
  const [route, setRoute] = useState('dashboard'); // 'dashboard' | 'privacy' | 'terms'
  const [selectedPincode, setSelectedPincode] = useState('700117'); // Default Khardaha
  const [envData, setEnvData] = useState(DEFAULT_ENV_DATA);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date().toLocaleTimeString());
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem('bengalgrid_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('bengalgrid_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark(prev => !prev);

  // Handle in-app routing via URL path or hash
  useEffect(() => {
    const handleLocation = () => {
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (path === '/privacy' || hash === '#/privacy' || hash === '#privacy') {
        setRoute('privacy');
        setOperatorSession(null);
      } else if (path === '/terms' || hash === '#/terms' || hash === '#terms') {
        setRoute('terms');
        setOperatorSession(null);
      } else if (path === '/' || path === '') {
        setRoute('dashboard');
      } else {
        setRoute('notfound');
        setOperatorSession(null);
      }
    };

    handleLocation();
    window.addEventListener('popstate', handleLocation);
    window.addEventListener('hashchange', handleLocation);
    return () => {
      window.removeEventListener('popstate', handleLocation);
      window.removeEventListener('hashchange', handleLocation);
    };
  }, []);

  const navigateTo = (target) => {
    if (target !== 'dashboard') {
      setOperatorSession(null);
    }
    setRoute(target);
    if (target === 'dashboard') {
      window.history.pushState({}, '', '/');
    } else {
      window.history.pushState({}, '', `/${target}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewModeChange = (mode) => {
    if (mode !== 'operator') {
      setOperatorSession(null);
    }
    setViewMode(mode);
    setRoute('dashboard');
  };

  // Active Substation corresponding to selected Pincode
  const activeSubstation = useMemo(() => {
    const matched = CURATED_SUBSTATIONS.find(s => s.pincode === selectedPincode);
    return matched || CURATED_SUBSTATIONS[0];
  }, [selectedPincode]);

  // Live Telemetry for the active substation
  const [telemetry, setTelemetry] = useState(() => 
    generateSubstationTelemetry(CURATED_SUBSTATIONS[0], DEFAULT_ENV_DATA)
  );

  // Automatically fetch real live weather & AQI from Open-Meteo on mount and when substation changes
  useEffect(() => {
    let isMounted = true;
    async function loadLiveTelemetry() {
      setIsRefreshing(true);
      const live = await fetchLiveEnvironmentalData(
        activeSubstation.lat,
        activeSubstation.lon,
        activeSubstation.area
      );
      if (isMounted && live) {
        setEnvData(live);
        setLastUpdated(live.timestamp);
        setTelemetry(generateSubstationTelemetry(activeSubstation, live, new Date()));
      }
      if (isMounted) {
        setIsRefreshing(false);
      }
    }

    loadLiveTelemetry();

    // Auto-sync with live Open-Meteo weather every 30 seconds
    const interval = setInterval(loadLiveTelemetry, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [activeSubstation.pincode, activeSubstation.lat, activeSubstation.lon, activeSubstation.area]);

  // Recalculate telemetry and risk when substation or env changes
  useEffect(() => {
    const updatedTelemetry = generateSubstationTelemetry(activeSubstation, envData);
    setTelemetry(updatedTelemetry);
  }, [activeSubstation, envData]);

  // AI Outage Risk Prediction
  const prediction = useMemo(() => {
    return predictRisk(telemetry, envData);
  }, [telemetry, envData]);

  // High-frequency telemetry heartbeat ticker (every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetry(() => generateSubstationTelemetry(activeSubstation, envData, new Date()));
      setLastUpdated(new Date().toLocaleTimeString());
    }, 5000);
    return () => clearInterval(interval);
  }, [activeSubstation, envData]);

  // Manual Refresh Handler (fetches fresh live Open-Meteo payload)
  const handleRefresh = async () => {
    setIsRefreshing(true);
    const live = await fetchLiveEnvironmentalData(
      activeSubstation.lat,
      activeSubstation.lon,
      activeSubstation.area
    );
    if (live) {
      setEnvData(live);
      setLastUpdated(live.timestamp);
      setTelemetry(generateSubstationTelemetry(activeSubstation, live, new Date()));
    }
    setIsRefreshing(false);
  };

  // Quick localities list
  const quickLocalities = [
    { pincode: '700117', label: 'Khardaha' },
    { pincode: '700118', label: 'Rahara' },
    { pincode: '700120', label: 'Barrackpore' },
    { pincode: '700091', label: 'Salt Lake' },
    { pincode: '700001', label: 'Central Kolkata' },
    { pincode: '700110', label: 'Sodepur' },
  ];

  return (
    <div className="min-h-screen bg-[#effafd] dark:bg-[#020826] text-[#03045e] dark:text-[#caf0f8] selection:bg-[#ade8f4] selection:text-[#03045e] dark:selection:bg-[#0077b6] dark:selection:text-white transition-colors duration-200 flex flex-col">
      {/* Collapsible Slide-Out Control Panel Drawer */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        viewMode={viewMode}
        setViewMode={handleViewModeChange}
        envData={envData}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        lastUpdated={lastUpdated}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        operatorSession={operatorSession}
        onLockSession={() => setOperatorSession(null)}
      />

      {/* Persistent Top Control Bar with Sidebar Drawer Toggle */}
      <header className="sticky top-0 z-30 bg-[#effafd]/90 dark:bg-[#020826]/90 backdrop-blur-md border-b border-[#90e0ef]/70 dark:border-[#0077b6]/40">
        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(prev => !prev)}
              aria-expanded={isSidebarOpen}
              aria-controls="bengalgrid-sidebar-drawer"
              aria-label={isSidebarOpen ? 'Close Control Panel' : 'Open Control Panel'}
              className={`p-2 rounded-lg border flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer shadow-sm ${
                isSidebarOpen
                  ? 'bg-[#0077b6] text-white border-[#48cae4]'
                  : 'bg-white dark:bg-[#041247] text-[#03045e] dark:text-[#caf0f8] border-[#90e0ef] dark:border-[#0077b6]/70 hover:bg-[#caf0f8]/50 dark:hover:bg-[#023e8a]'
              }`}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
              <span className="hidden sm:inline">Control Panel</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-[#0077b6] text-white shadow-sm">
                <Zap className="w-3.5 h-3.5 fill-white" />
              </span>
              <span className="text-sm font-extrabold tracking-tight text-[#03045e] dark:text-white">
                BengalGrid <span className="text-[#0077b6] dark:text-[#48cae4]">AI</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-md bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/60 text-[#023e8a] dark:text-[#90e0ef]">
              {viewMode === 'operator' ? 'SCADA Operator View' : 'Citizen Portal'}
            </span>
            {viewMode === 'operator' && operatorSession && (
              <button
                type="button"
                onClick={() => setOperatorSession(null)}
                aria-label="Lock Operator Console and Sign Out"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 border border-rose-200 dark:border-rose-500/40 text-[11px] font-semibold text-rose-800 dark:text-rose-200 cursor-pointer transition-colors"
              >
                <Lock className="w-3 h-3" />
                <span>Lock</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Dashboard Content */}
      <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-y-auto max-w-7xl mx-auto w-full flex flex-col justify-between">
        {route === 'privacy' ? (
          <PrivacyPolicy onBack={() => navigateTo('dashboard')} />
        ) : route === 'terms' ? (
          <TermsAndConditions onBack={() => navigateTo('dashboard')} />
        ) : route === 'notfound' ? (
          <div className="max-w-xl mx-auto my-12 p-8 rounded-2xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card text-center space-y-4">
            <span className="text-xs font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-[#caf0f8] dark:bg-[#023e8a] text-[#0077b6] dark:text-[#48cae4]">
              404 • Route Not Found
            </span>
            <h1 className="text-2xl font-extrabold text-[#03045e] dark:text-white">
              Page Not Found
            </h1>
            <p className="text-xs text-[#023e8a]/85 dark:text-[#ade8f4]">
              The requested path does not exist in BengalGrid AI. Return to the main dashboard to view grid telemetry and outage readiness.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="px-4 py-2 rounded-lg bg-[#0077b6] hover:bg-[#023e8a] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        ) : viewMode === 'citizen' ? (
          /* ========================================================
             CITIZEN OUTAGE READINESS PORTAL VIEW
             ======================================================== */
          <div className="space-y-6">
            {/* Simulation Disclaimer Banner */}
            <div className="p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs leading-relaxed flex items-start gap-2.5 font-medium shadow-sm">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold">⚠️ SIMULATION FOR DEMONSTRATION PURPOSES:</strong> Not affiliated with, or an official service of, WBSEDCL, CESC, or WBSETCL. All SMS messages, bill credits, and grid telemetry shown are synthetically generated and not real.
              </div>
            </div>

            {/* Hero Section Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[11px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-[#caf0f8] dark:bg-[#023e8a]/80 text-[#023e8a] dark:text-[#90e0ef] border border-[#90e0ef] dark:border-[#0096c7]/60 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0077b6] dark:bg-[#48cae4] animate-pulse" />
                    Citizen Transparency Portal
                  </span>
                  <span className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef] font-medium">
                    West Bengal Smart Grid Digital Twin
                  </span>
                </div>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#03045e] dark:text-white">
                  Are You at Risk of a Power Cut?
                </h1>
                <p className="text-xs md:text-sm text-[#023e8a]/85 dark:text-[#ade8f4]/90 mt-1">
                  AI-driven 4-hour thermal stress forecasting for Khardaha, Barrackpore, Salt Lake & Greater Kolkata
                </p>
              </div>

              {/* Status Pill & Theme Toggle in Hero */}
              <div className="flex items-center gap-2 flex-wrap self-start md:self-auto">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/60 shadow-sm">
                  <span className={`w-2 h-2 rounded-full ${envData.is_live ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                  <span className="text-xs font-semibold text-[#03045e] dark:text-[#caf0f8]">
                    {envData.is_live ? `Live Open-Meteo (${envData.latency_ms || 120}ms)` : 'Offline Fallback Active'}
                  </span>
                  <span className="text-[10px] font-mono text-[#023e8a] dark:text-[#90e0ef] bg-[#caf0f8] dark:bg-[#023e8a] px-1.5 py-0.5 rounded font-bold border border-[#90e0ef] dark:border-[#0096c7]/60">
                    {envData.is_live ? 'Live Weather API' : 'Synthetic Physics'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-pressed={isDark}
                  aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#041247] border text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] hover:bg-[#caf0f8]/50 dark:hover:bg-[#023e8a]/80 shadow-sm transition-colors cursor-pointer ${
                    isDark ? 'border-[#48cae4]/70' : 'border-[#90e0ef]'
                  }`}
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-[#48cae4]" /> : <Moon className="w-3.5 h-3.5 text-[#0077b6]" />}
                  <span>{isDark ? 'Light' : 'Dark'}</span>
                </button>
              </div>
            </div>

            {/* Pincode Search and Quick Locality Chips Bar */}
            <div className="p-4 rounded-xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Search Dropdown */}
              <div className="flex-1 max-w-md">
                <label htmlFor="citizen-pincode-select" className="text-[11px] font-bold uppercase tracking-wider text-[#023e8a]/80 dark:text-[#90e0ef] block mb-1.5 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#48cae4]" />
                  Select or Enter 6-Digit West Bengal Pincode:
                </label>
                <div className="relative">
                  <select
                    id="citizen-pincode-select"
                    aria-label="Select 6-Digit West Bengal Pincode"
                    value={selectedPincode}
                    onChange={(e) => setSelectedPincode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#caf0f8]/30 dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 hover:border-[#0096c7] dark:hover:border-[#48cae4] text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4] focus:bg-white dark:focus:bg-[#03045e] transition-colors"
                  >
                    {PINCODE_OPTIONS.map(opt => (
                      <option key={opt.pincode} value={opt.pincode}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Select Locality Chips */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#023e8a]/80 dark:text-[#90e0ef] block mb-1.5">
                  Quick Select Localities:
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {quickLocalities.map((loc) => (
                    <button
                      key={loc.pincode}
                      onClick={() => setSelectedPincode(loc.pincode)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        selectedPincode === loc.pincode
                          ? 'bg-[#0077b6] dark:bg-[#00b4d8] text-white dark:text-[#03045e] shadow-sm'
                          : 'bg-[#caf0f8]/50 dark:bg-[#023e8a]/50 hover:bg-[#ade8f4] dark:hover:bg-[#0077b6]/60 text-[#03045e] dark:text-[#caf0f8] border border-[#90e0ef] dark:border-[#0077b6]/60'
                      }`}
                    >
                      {loc.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Critical System Alert Status Banner */}
            <StatusBanner 
              prediction={prediction} 
              substation={activeSubstation}
              telemetry={telemetry}
            />

            {/* Neighborhood Distribution Transformer 3D Digital Twin */}
            <ErrorBoundary fallbackTitle="3D Transformer Twin Unavailable">
              <Suspense fallback={<div className="h-80 rounded-2xl border border-[#90e0ef] dark:border-[#0077b6]/50 bg-white dark:bg-[#041247] animate-pulse" />}>
                <CitizenTransformer3D
                  pincode={selectedPincode}
                  areaName={activeSubstation.area}
                  telemetry={telemetry}
                  prediction={prediction}
                />
              </Suspense>
            </ErrorBoundary>

            {/* Telemetry Metrics Row (4 SCADA Cards) */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[#023e8a] dark:text-[#90e0ef]">
                  Feeder SCADA Telemetry (Simulated Demo)
                </span>
                <span className="text-[11px] font-mono font-medium text-[#0077b6] dark:text-[#48cae4]">
                  Simulated Grid Stream (Demo) • Synthesized 24ms
                </span>
              </div>
              <TelemetryCards 
                substation={activeSubstation}
                telemetry={telemetry}
                prediction={prediction}
              />
            </div>

            {/* Explainability & Demand Response Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Plain Language Explainability */}
              <ExplainabilityCard 
                attributions={prediction.plain_language_attributions}
              />

              {/* Citizen Voluntary Demand Response */}
              <DemandResponseWidget 
                pincode={selectedPincode}
                areaName={activeSubstation.area}
              />
            </div>

            {/* Citizen Readiness Recommendations Widgets */}
            <CitizenReadiness 
              pincode={selectedPincode}
              areaName={activeSubstation.area}
            />
          </div>
        ) : !operatorSession ? (
          /* ========================================================
             EPHEMERAL SCADA OPERATOR LOGIN GATE (IN-MEMORY ONLY)
             ======================================================== */
          <OperatorLoginGate
            onAuthenticate={setOperatorSession}
            onReturnCitizen={() => handleViewModeChange('citizen')}
          />
        ) : (
          /* ========================================================
             SCADA OPERATOR DIGITAL TWIN CONSOLE VIEW
             ======================================================== */
          <ErrorBoundary fallbackTitle="SCADA Operator Console Failed to Load" onReset={() => handleViewModeChange('citizen')}>
            <Suspense fallback={<OperatorConsoleSkeleton />}>
              <OperatorConsole
                envData={envData}
                isDark={isDark}
                onToggleTheme={toggleTheme}
                operatorSession={operatorSession}
                onLockSession={() => setOperatorSession(null)}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* Global Application Footer */}
        <Footer onNavigate={navigateTo} />
      </main>
    </div>
  );
}
