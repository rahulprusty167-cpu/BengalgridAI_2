import React from 'react';
import { Mail, Shield, FileText, Zap } from 'lucide-react';

export default function Footer({ onNavigate }) {
  // Handler for navigation (supports both prop handler and URL pushState)
  const handleLinkClick = (e, path) => {
    e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  return (
    <footer className="mt-12 pt-8 pb-10 border-t border-[#90e0ef] dark:border-[#0077b6]/50 text-[#023e8a]/80 dark:text-[#90e0ef] text-xs">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        {/* Project Branding & Description */}
        <div className="space-y-1.5 max-w-xl">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-[#0077b6] text-white">
              <Zap className="w-3.5 h-3.5 fill-white" />
            </div>
            <span className="text-sm font-bold text-[#03045e] dark:text-white tracking-tight">
              BengalGrid <span className="text-[#0077b6] dark:text-[#48cae4]">AI</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#caf0f8] dark:bg-[#023e8a] text-[#023e8a] dark:text-[#ade8f4] border border-[#90e0ef] dark:border-[#0077b6] font-semibold">
              Research Prototype
            </span>
          </div>
          <p className="text-xs text-[#023e8a]/85 dark:text-[#ade8f4]/90 leading-relaxed">
            An experimental personal demonstration project exploring AI-driven transformer thermal stress forecasting and voluntary pre-emptive demand response in West Bengal.
          </p>
          <p className="text-[11px] text-[#0077b6] dark:text-[#48cae4]">
            ⚠️ Simulation for educational purposes only. Not affiliated with WBSEDCL, CESC, or WBSETCL.
          </p>
        </div>

        {/* Contact & Legal Navigation Links */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 self-start md:self-auto">
          {/* Contact Email */}
          <div className="flex items-center gap-1.5 text-[#023e8a] dark:text-[#ade8f4] hover:text-[#03045e] dark:hover:text-white transition-colors">
            <Mail className="w-3.5 h-3.5 text-[#0096c7] dark:text-[#48cae4]" />
            {/* TODO: Update contact email when provided */}
            <a 
              href="mailto:contact@bengalgrid.ai"
              className="hover:underline font-mono text-[11px]"
            >
              contact@bengalgrid.ai
            </a>
          </div>

          <div className="flex items-center gap-3 border-l border-[#90e0ef] dark:border-[#0077b6]/50 pl-4">
            <a
              href="/privacy"
              onClick={(e) => handleLinkClick(e, 'privacy')}
              className="inline-flex items-center gap-1 text-[#023e8a] dark:text-[#ade8f4] hover:text-[#0077b6] dark:hover:text-[#48cae4] font-medium transition-colors"
            >
              <Shield className="w-3.5 h-3.5 text-[#0096c7] dark:text-[#48cae4]" />
              <span>Privacy Policy</span>
            </a>

            <span className="text-[#90e0ef] dark:text-[#0077b6]">•</span>

            <a
              href="/terms"
              onClick={(e) => handleLinkClick(e, 'terms')}
              className="inline-flex items-center gap-1 text-[#023e8a] dark:text-[#ade8f4] hover:text-[#0077b6] dark:hover:text-[#48cae4] font-medium transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#0096c7] dark:text-[#48cae4]" />
              <span>Terms & Conditions</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
