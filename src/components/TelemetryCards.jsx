import React from 'react';
import { MapPin, Gauge, Thermometer, ShieldAlert } from 'lucide-react';

export default function TelemetryCards({ substation, telemetry, prediction }) {
  const loadPct = telemetry.load_percentage;
  const oilTemp = telemetry.transformer_oil_temp_c;
  const riskPct = prediction.risk_percentage;
  const isSafe = riskPct < 45;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* 1. Substation Feeding Area */}
      <div className="bg-white dark:bg-[#041247] p-5 rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card hover:border-[#00b4d8] dark:hover:border-[#48cae4]/70 transition-colors flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-[#023e8a]/80 dark:text-[#90e0ef] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Serving Locality
            </span>
            <div className="p-1.5 rounded-lg bg-[#caf0f8] dark:bg-[#023e8a] text-[#0077b6] dark:text-[#48cae4] border border-[#90e0ef] dark:border-[#0077b6]">
              <MapPin className="w-4 h-4" />
            </div>
          </div>

          <div className="text-2xl font-bold text-[#03045e] dark:text-white tracking-tight mb-1 truncate">
            {substation.area}
          </div>
          <span className="text-xs text-[#023e8a]/75 dark:text-[#ade8f4]/80">
            {substation.name}
          </span>
        </div>

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#caf0f8] dark:border-[#0077b6]/40 text-xs">
          <span className="font-medium text-[#023e8a] dark:text-[#90e0ef]">Grid Operator</span>
          <span className="font-semibold text-[#03045e] dark:text-[#caf0f8] bg-[#caf0f8]/70 dark:bg-[#023e8a]/80 px-2 py-0.5 rounded border border-[#90e0ef] dark:border-[#0077b6]">
            {substation.operator} • {substation.voltage_kv} kV
          </span>
        </div>
      </div>

      {/* 2. Transformer Load Ratio */}
      <div className="bg-white dark:bg-[#041247] p-5 rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card hover:border-[#00b4d8] dark:hover:border-[#48cae4]/70 transition-colors flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-[#023e8a]/80 dark:text-[#90e0ef] mb-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Feeder Load Ratio
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-amber-500/15 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-500/40">
                {telemetry.telemetry_source || 'Simulated'}
              </span>
            </div>
            <div className={`p-1.5 rounded-lg border ${
              loadPct < 75 ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-100 dark:border-emerald-500/40' :
              loadPct < 85 ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-100 dark:border-amber-500/40' :
              'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border-rose-100 dark:border-rose-500/40'
            }`}>
              <Gauge className="w-4 h-4" />
            </div>
          </div>

          <div className="flex items-baseline gap-1.5 mb-2">
            <span className="text-3xl font-bold font-mono text-[#03045e] dark:text-white tracking-tight">
              {loadPct}
            </span>
            <span className="text-sm font-semibold text-[#0077b6] dark:text-[#48cae4]">%</span>
            <span className={`ml-auto text-xs font-semibold px-2 py-0.5 rounded ${
              loadPct < 75 ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40' :
              loadPct < 85 ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/40' :
              'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/40'
            }`}>
              {loadPct < 75 ? 'Optimal' : loadPct < 85 ? 'Elevated' : 'Overload'}
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2 rounded-full bg-[#caf0f8]/70 dark:bg-[#020b33] overflow-hidden mb-2">
            <div 
              className={`h-full rounded-full transition-all duration-300 ${
                loadPct < 75 ? 'bg-emerald-600 dark:bg-emerald-500' :
                loadPct < 85 ? 'bg-amber-500' :
                'bg-rose-600 dark:bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, loadPct)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#023e8a]/80 dark:text-[#90e0ef] pt-3 border-t border-[#caf0f8] dark:border-[#0077b6]/40 font-mono">
          <span>Cap: {substation.capacity_mva} MVA</span>
          <span className="text-[#03045e] dark:text-[#caf0f8] font-semibold">{telemetry.active_power_mw} MW Active</span>
        </div>
      </div>

      {/* 3. Transformer Oil Temp */}
      <div className="bg-white dark:bg-[#041247] p-5 rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card hover:border-[#00b4d8] dark:hover:border-[#48cae4]/70 transition-colors flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-[#023e8a]/80 dark:text-[#90e0ef] mb-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Transformer Oil Temp
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-amber-500/15 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-500/40">
                {telemetry.telemetry_source || 'Simulated'}
              </span>
            </div>
            <div className="p-1.5 rounded-lg bg-[#caf0f8] dark:bg-[#023e8a] text-[#0077b6] dark:text-[#48cae4] border border-[#90e0ef] dark:border-[#0077b6]">
              <Thermometer className="w-4 h-4" />
            </div>
          </div>

          <div className="flex items-baseline gap-1.5 mb-2">
            <span className="text-3xl font-bold font-mono text-[#03045e] dark:text-white tracking-tight">
              {oilTemp}
            </span>
            <span className="text-sm font-semibold text-[#0077b6] dark:text-[#48cae4]">°C</span>
            <span className="ml-auto text-xs font-mono text-[#023e8a]/75 dark:text-[#90e0ef]">
              Threshold: 85°C
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2 rounded-full bg-[#caf0f8]/70 dark:bg-[#020b33] overflow-hidden mb-2">
            <div 
              className={`h-full rounded-full transition-all duration-300 ${
                oilTemp < 72 ? 'bg-emerald-600 dark:bg-emerald-500' :
                oilTemp < 80 ? 'bg-amber-500' :
                'bg-rose-600 dark:bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, (oilTemp / 85) * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#023e8a]/80 dark:text-[#90e0ef] pt-3 border-t border-[#caf0f8] dark:border-[#0077b6]/40 font-mono">
          <span>Ambient: {telemetry.ambient_temp_c}°C</span>
          <span className="text-[#03045e] dark:text-[#caf0f8] font-semibold">Rise: +{telemetry.temperature_delta_c}°C</span>
        </div>
      </div>

      {/* 4. AI Outage Risk (4h) */}
      <div className="bg-white dark:bg-[#041247] p-5 rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card hover:border-[#00b4d8] dark:hover:border-[#48cae4]/70 transition-colors flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-[#023e8a]/80 dark:text-[#90e0ef] mb-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Outage Risk (4h Lookahead)
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-[#caf0f8] dark:bg-[#023e8a] text-[#023e8a] dark:text-[#90e0ef] border border-[#90e0ef] dark:border-[#0077b6]">
                AI Forecast
              </span>
            </div>
            <div className={`p-1.5 rounded-lg border ${
              isSafe ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-100 dark:border-emerald-500/40' :
              riskPct < 75 ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-100 dark:border-amber-500/40' :
              'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border-rose-100 dark:border-rose-500/40'
            }`}>
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>

          <div className="flex items-baseline gap-1.5 mb-2">
            <span className={`text-3xl font-bold font-mono tracking-tight ${
              isSafe ? 'text-emerald-800 dark:text-emerald-300' : riskPct < 75 ? 'text-amber-800 dark:text-amber-300' : 'text-rose-700 dark:text-rose-300'
            }`}>
              {riskPct}%
            </span>
            <span className="text-xs font-medium text-[#023e8a]/75 dark:text-[#90e0ef]">Probability</span>
            <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded uppercase ${
              isSafe ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40' :
              riskPct < 75 ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/40' :
              'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/40'
            }`}>
              {prediction.status}
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2 rounded-full bg-[#caf0f8]/70 dark:bg-[#020b33] overflow-hidden mb-2">
            <div 
              className={`h-full rounded-full transition-all duration-300 ${
                isSafe ? 'bg-emerald-600 dark:bg-emerald-500' :
                riskPct < 75 ? 'bg-amber-500' :
                'bg-rose-600 dark:bg-rose-500'
              }`}
              style={{ width: `${riskPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#023e8a]/80 dark:text-[#90e0ef] pt-3 border-t border-[#caf0f8] dark:border-[#0077b6]/40 font-mono">
          <span>Lookahead: 4 Hours</span>
          <span className="text-[#03045e] dark:text-[#caf0f8] font-semibold">XGBoost ML</span>
        </div>
      </div>
    </div>
  );
}

