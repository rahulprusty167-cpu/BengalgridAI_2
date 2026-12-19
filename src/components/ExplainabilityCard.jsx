import React from 'react';
import { Brain, Info } from 'lucide-react';

export default function ExplainabilityCard({ attributions }) {
  return (
    <div className="p-5 rounded-xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#caf0f8] dark:bg-[#023e8a] text-[#0077b6] dark:text-[#48cae4] border border-[#90e0ef] dark:border-[#0077b6]">
              <Brain className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold tracking-tight text-[#03045e] dark:text-white">
              AI Risk Explainability Audit
            </h3>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#caf0f8]/70 dark:bg-[#023e8a] text-[#023e8a] dark:text-[#90e0ef] border border-[#90e0ef] dark:border-[#0077b6] uppercase font-semibold">
            SHAP Decomposed
          </span>
        </div>

        <p className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef] mb-4">
          XGBoost + SHAP TreeExplainer decomposing atmospheric vs electrical transformer stressors.
        </p>

        {/* Attribution Items */}
        <div className="space-y-2.5">
          {attributions.map((attr, idx) => (
            <div 
              key={idx}
              className="p-3 rounded-lg bg-[#caf0f8]/25 dark:bg-[#020b33]/80 border-l-4 border-l-[#0077b6] dark:border-l-[#00b4d8] border-y border-r border-[#90e0ef] dark:border-[#0077b6]/50"
            >
              <div className="flex items-start gap-2.5">
                <span className="text-[11px] font-mono font-bold text-[#03045e] dark:text-[#caf0f8] px-1.5 py-0.5 rounded bg-[#ade8f4] dark:bg-[#023e8a] mt-0.5 flex-shrink-0">
                  #{idx + 1}
                </span>
                <p className="text-xs text-[#03045e]/90 dark:text-[#caf0f8]/95 leading-relaxed font-medium">
                  {attr}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Corporate Advisory Footer */}
      <div className="mt-4 p-3 rounded-lg bg-[#caf0f8]/35 dark:bg-[#023e8a]/40 border border-[#90e0ef] dark:border-[#0077b6]/50 text-xs text-[#023e8a] dark:text-[#ade8f4] leading-relaxed flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#0077b6] dark:text-[#48cae4] flex-shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#03045e] dark:text-white">Operational Methodology:</strong> Unlike conventional reactive SCADA alarms, BengalGrid AI correlates regional heat index and environmental metrics to forecast thermal accumulation <strong className="text-[#0077b6] dark:text-[#48cae4]">4 hours in advance</strong>.
        </div>
      </div>
    </div>
  );
}

