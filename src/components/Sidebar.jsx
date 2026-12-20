import { useEffect } from 'react';
import {
  Zap,
  Users,
  Cpu,
  Thermometer,
  Droplets,
  Flame,
  Wind,
  RefreshCw,
  Activity,
  Radio,
  Clock,
  Sun,
  Moon,
  X,
  Lock
} from 'lucide-react';

export default function Sidebar({
  isOpen = false,
  onClose,
  viewMode,
  setViewMode,
  envData,
  onRefresh,
  isRefreshing,
  lastUpdated,
  isDark,
  onToggleTheme,
  operatorSession,
  onLockSession
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const selectPortal = (mode) => {
    setViewMode(mode);
    onClose?.();
  };

  return (
    <>
      {/* Semi-transparent Backdrop when drawer is open */}
      <div
        aria-hidden="true"
        onClick={() => onClose?.()}
        className={`fixed inset-0 z-40 bg-[#020826]/55 backdrop-blur-[1px] transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        id="bengalgrid-sidebar-drawer"
        aria-label="Grid Operations Control Panel"
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] overflow-y-auto bg-gradient-to-b from-[#03045e] via-[#03045e] to-[#023e8a] border-r border-[#0077b6]/40 dark:border-[#00b4d8]/25 flex flex-col p-5 text-[#caf0f8] shadow-2xl transform transition-[transform,visibility] duration-300 ease-in-out ${
          isOpen ? 'translate-x-0 visible pointer-events-auto' : '-translate-x-full invisible pointer-events-none'
        }`}
      >
        {/* Brand Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-[#023e8a] text-[#ade8f4] border border-[#0077b6] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#48cae4]" />
              Grid Operations Twin
            </span>

            <div className="flex items-center gap-1.5">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-pressed={isDark}
                  aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold bg-[#023e8a] hover:bg-[#0077b6] text-[#caf0f8] border flex items-center gap-1 transition-colors cursor-pointer ${
                    isDark ? 'border-[#48cae4]/70' : 'border-[#0077b6]'
                  }`}
                >
                  {isDark ? <Sun className="w-3 h-3 text-[#48cae4]" /> : <Moon className="w-3 h-3 text-[#ade8f4]" />}
                  <span>{isDark ? 'Light' : 'Dark'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onClose?.()}
                aria-label="Close Control Panel"
                className="p-1.5 rounded-md bg-[#023e8a] hover:bg-[#0077b6] text-[#caf0f8] border border-[#0077b6] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-[#0077b6] to-[#00b4d8] text-white shadow-sm">
              <Zap className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-1">
                BengalGrid <span className="text-[#48cae4] font-bold">AI</span>
              </h2>
              <p className="text-xs text-[#90e0ef] font-medium">State Distribution Telemetry</p>
            </div>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="mb-6">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#90e0ef] block mb-2">
            Portal View
          </label>
          <div className="p-1 rounded-lg bg-[#023e8a]/70 border border-[#0077b6]/60 grid grid-cols-1 gap-1">
            <button
              type="button"
              onClick={() => selectPortal('citizen')}
              aria-pressed={viewMode === 'citizen'}
              aria-label="Switch to Citizen Outage Readiness view"
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-semibold transition-colors border cursor-pointer ${
                viewMode === 'citizen'
                  ? 'bg-[#0077b6] text-white shadow-sm border-[#48cae4]/50'
                  : 'border-transparent text-[#ade8f4] hover:text-white hover:bg-[#0077b6]/40'
              }`}
            >
              <Users className={`w-4 h-4 ${viewMode === 'citizen' ? 'text-[#caf0f8]' : 'text-[#48cae4]'}`} />
              <span>Citizen Outage Readiness</span>
            </button>

            <button
              type="button"
              onClick={() => selectPortal('operator')}
              aria-pressed={viewMode === 'operator'}
              aria-label="Switch to SCADA Operator Digital Twin view"
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs font-semibold transition-colors border cursor-pointer ${
                viewMode === 'operator'
                  ? 'bg-[#0077b6] text-white shadow-sm border-[#48cae4]/50'
                  : 'border-transparent text-[#ade8f4] hover:text-white hover:bg-[#0077b6]/40'
              }`}
            >
              <span className="flex items-center gap-2">
                <Cpu className={`w-4 h-4 ${viewMode === 'operator' ? 'text-[#caf0f8]' : 'text-[#48cae4]'}`} />
                <span>SCADA Operator Console</span>
              </span>
              {!operatorSession && <Lock className="w-3 h-3 text-[#90e0ef]" />}
            </button>
          </div>

          {operatorSession && onLockSession && (
            <button
              type="button"
              onClick={() => {
                onLockSession();
                onClose?.();
              }}
              className="mt-2 w-full py-1.5 px-3 rounded-md bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>Lock / Sign Out ({operatorSession.employeeId})</span>
            </button>
          )}
        </div>

        {/* Live Environmental Feeds */}
        <div className="flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#48cae4]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#caf0f8]">
                  Environmental Telemetry
                </span>
              </div>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-bold flex items-center gap-1 ${
                envData.is_live
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                  : 'bg-[#023e8a] text-[#ade8f4] border-[#0096c7]'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${envData.is_live ? 'bg-emerald-400 animate-pulse' : 'bg-[#90e0ef]'}`} />
                {envData.is_live ? 'Live Open-Meteo' : 'Fallback'}
              </span>
            </div>

            {/* Locality & Satellite Ping Info */}
            <div className="flex items-center justify-between text-[10px] font-mono text-[#90e0ef] mb-2.5 px-0.5">
              <span>Station: <strong className="text-white">{envData.area || 'Khardaha'}</strong></span>
              <span className="text-[#48cae4] font-semibold">
                {envData.is_live ? (envData.latency_ms ? `${envData.latency_ms}ms ping` : 'Live Weather API') : 'Fallback Physics'}
              </span>
            </div>

            {/* Flat Corporate Data Cards */}
            <div className="grid grid-cols-2 gap-2.5 mb-3">
              {/* Ambient Temp */}
              <div className="p-3 rounded-lg bg-[#023e8a]/60 border border-[#0077b6]/60 hover:border-[#48cae4] transition-colors">
                <div className="flex items-center justify-between text-[#90e0ef] mb-1">
                  <span className="text-xs font-medium">Ambient Temp</span>
                  <Thermometer className="w-3.5 h-3.5 text-[#48cae4]" />
                </div>
                <div className="text-lg font-bold font-mono text-white flex items-baseline gap-0.5">
                  {envData.temperature_c}
                  <span className="text-xs text-[#90e0ef] font-sans">°C</span>
                </div>
              </div>

              {/* Relative Humidity */}
              <div className="p-3 rounded-lg bg-[#023e8a]/60 border border-[#0077b6]/60 hover:border-[#48cae4] transition-colors">
                <div className="flex items-center justify-between text-[#90e0ef] mb-1">
                  <span className="text-xs font-medium">Humidity</span>
                  <Droplets className="w-3.5 h-3.5 text-[#00b4d8]" />
                </div>
                <div className="text-lg font-bold font-mono text-white flex items-baseline gap-0.5">
                  {envData.relative_humidity_pct}
                  <span className="text-xs text-[#90e0ef] font-sans">%</span>
                </div>
              </div>

              {/* Heat Index */}
              <div className="p-3 rounded-lg bg-[#023e8a]/60 border border-[#0077b6]/60 hover:border-[#48cae4] transition-colors">
                <div className="flex items-center justify-between text-[#90e0ef] mb-1">
                  <span className="text-xs font-medium">Heat Index</span>
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-lg font-bold font-mono text-amber-300 flex items-baseline gap-0.5">
                  {envData.apparent_temperature_c}
                  <span className="text-xs text-amber-200/80 font-sans">°C</span>
                </div>
              </div>

              {/* Air Quality Index */}
              <div className="p-3 rounded-lg bg-[#023e8a]/60 border border-[#0077b6]/60 hover:border-[#48cae4] transition-colors">
                <div className="flex items-center justify-between text-[#90e0ef] mb-1">
                  <span className="text-xs font-medium">US AQI</span>
                  <Wind className="w-3.5 h-3.5 text-rose-400" />
                </div>
                <div className="text-lg font-bold font-mono text-rose-300 flex items-baseline gap-1">
                  {envData.aqi_us}
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-sans uppercase font-bold ${
                    (envData.aqi_us || 100) > 200 ? 'bg-purple-500/30 text-purple-200 border border-purple-400/40' :
                    (envData.aqi_us || 100) > 150 ? 'bg-rose-500/30 text-rose-200 border border-rose-400/40' :
                    (envData.aqi_us || 100) > 100 ? 'bg-amber-500/30 text-amber-200 border border-amber-400/40' :
                    'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                  }`}>
                    {envData.aqi_category || 'Poor'}
                  </span>
                </div>
              </div>
            </div>

            {/* AC Stress Factor Flat Card */}
            <div className="p-3.5 rounded-lg bg-[#0077b6]/35 border border-[#00b4d8]/50 mb-4">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#48cae4]" />
                  <span className="text-xs font-bold text-[#caf0f8] uppercase tracking-wider">
                    Cooling Load Factor
                  </span>
                </div>
                <span className="text-base font-bold font-mono text-[#48cae4]">
                  {envData.ac_load_stress_factor}x
                </span>
              </div>
              <p className="text-[11px] text-[#ade8f4] leading-relaxed">
                Elevated heat index and air quality stress drive continuous compressor duty cycles across feeders.
              </p>
            </div>
          </div>

          {/* Footer Controls & Telemetry Status */}
          <div className="pt-4 border-t border-[#0077b6]/50">
            <div className="flex items-center justify-between text-xs text-[#ade8f4] mb-2.5">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-[#48cae4] animate-pulse" />
                {envData.is_live ? 'Live Weather Synced' : 'Simulated Grid Telemetry (Demo)'}
              </span>
              <span className="font-mono text-[11px] text-[#90e0ef]">{envData.latency_ms ? `${envData.latency_ms}ms ping` : '50 Nodes • 5s'}</span>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh Environmental and Grid Telemetry"
              className="w-full py-2 px-3 rounded-lg bg-[#00b4d8] hover:bg-[#48cae4] text-[#03045e] text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Synchronizing...' : 'Refresh Telemetry'}</span>
            </button>

            <p className="text-[11px] text-[#90e0ef] text-center mt-2.5 font-mono flex items-center justify-center gap-1">
              <Clock className="w-3 h-3 text-[#48cae4]" />
              Last Updated: {lastUpdated}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
