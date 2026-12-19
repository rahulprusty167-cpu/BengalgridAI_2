import React from 'react';
import { ArrowLeft, FileText, AlertTriangle, Scale, Mail } from 'lucide-react';

export default function TermsAndConditions({ onBack }) {
  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-6">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/60 text-[#03045e] dark:text-[#caf0f8] hover:bg-[#caf0f8]/50 dark:hover:bg-[#023e8a]/60 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4 text-[#0077b6] dark:text-[#48cae4]" />
        <span>Return to Dashboard</span>
      </button>

      {/* Header */}
      <div className="bg-white dark:bg-[#041247] p-6 md:p-8 rounded-2xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="p-2 rounded-xl bg-[#0077b6] text-white shadow-sm">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-[#03045e] dark:text-white tracking-tight">
              Terms & Conditions
            </h1>
            <p className="text-xs text-[#023e8a]/75 dark:text-[#90e0ef]">
              BengalGrid AI Demonstration Prototype • Last Updated: September 2026
            </p>
          </div>
        </div>

        {/* Demo Disclaimer Alert */}
        <div className="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs leading-relaxed flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">Important Notice:</strong> BengalGrid AI is an experimental educational and research digital twin demonstration. It is not an official portal of WBSEDCL, CESC, or WBSETCL.
          </div>
        </div>
      </div>

      {/* Terms Content Body */}
      <div className="bg-white dark:bg-[#041247] p-6 md:p-8 rounded-2xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card space-y-6 text-sm text-[#023e8a] dark:text-[#ade8f4] leading-relaxed">
        {/* ==================================================================== */}
        {/* TODO: Paste finalized legal terms and conditions here               */}
        {/* Replace the placeholder sections below with your finalized legal wording */}
        {/* ==================================================================== */}

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#03045e] dark:text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#0077b6] dark:text-[#48cae4]" />
            1. Educational Simulation Scope
          </h2>
          <p className="text-xs text-[#023e8a]/85 dark:text-[#ade8f4]/90 leading-relaxed">
            BengalGrid AI is developed exclusively for technical showcase, machine learning interpretability, and digital twin simulation purposes. All grid telemetry, feeder thermal status indicators, transformer risk percentages, and demand response dispatches are model-generated approximations and should not be used as real-time life-safety operational data.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#03045e] dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            2. Non-Affiliation and Utility Disclaimers
          </h2>
          <p className="text-xs text-[#023e8a]/85 dark:text-[#ade8f4]/90 leading-relaxed">
            West Bengal State Electricity Distribution Company Limited (WBSEDCL), CESC Limited, and West Bengal State Electricity Transmission Company Limited (WBSETCL) names and trademarks are referenced strictly for geographic context and modeling demonstration. This site is not sponsored, endorsed, or affiliated with any government authority or public utility.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#03045e] dark:text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#0077b6] dark:text-[#48cae4]" />
            3. No Real Monetary Transactions or Bill Credits
          </h2>
          <p className="text-xs text-[#023e8a]/85 dark:text-[#ade8f4]/90 leading-relaxed">
            Any references to "bill credits", "micro-rebates", or rupee amounts (₹) within the Demand Response modules are simulated gameplay elements. No real financial obligations, credits, debits, or billing modifications occur or are implied.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#03045e] dark:text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#0077b6] dark:text-[#48cae4]" />
            4. Inquiries & Feedback
          </h2>
          <p className="text-xs text-[#023e8a]/85 dark:text-[#ade8f4]/90 leading-relaxed">
            For questions regarding licensing, source code, or terms of use:
            {/* TODO: Replace contact email with your finalized address */}
            <span className="font-mono text-[#0077b6] dark:text-[#48cae4] font-semibold ml-1">contact@bengalgrid.ai</span>
          </p>
        </section>
      </div>
    </div>
  );
}
