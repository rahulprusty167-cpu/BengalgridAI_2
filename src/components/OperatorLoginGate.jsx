import { useState } from 'react';
import { ShieldCheck, Lock, UserCheck, Building2, ArrowRight, ArrowLeft } from 'lucide-react';
import { CURATED_SUBSTATIONS } from '../data/substationsData';

/**
 * Ephemeral in-memory SCADA Operator login gate.
 * STRICT PRIVACY: Credentials are held ONLY in React component state (App.jsx useState)
 * and never persisted to localStorage, sessionStorage, cookies, or external APIs.
 */
export default function OperatorLoginGate({ onAuthenticate, onReturnCitizen }) {
  const [operatorName, setOperatorName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [role, setRole] = useState('Grid Shift Engineer');
  const [substationScope, setSubstationScope] = useState('ALL');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = operatorName.trim();
    const cleanId = employeeId.trim();

    if (cleanName.length < 2 || cleanId.length < 2) {
      setError('Please enter both your Operator Name and Employee ID (at least 2 characters each) to start a demo session.');
      return;
    }

    setError('');
    onAuthenticate({
      operatorName: cleanName,
      employeeId: cleanId.toUpperCase(),
      role,
      substationScope,
      authenticatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  };

  return (
    <div className="max-w-lg mx-auto my-6 md:my-10 p-6 md:p-8 rounded-2xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/60 shadow-card">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-[#0077b6] text-white shadow-sm">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#0077b6] dark:text-[#48cae4] block">
              SCADA Access Gate
            </span>
            <h2 className="text-lg md:text-xl font-extrabold text-[#03045e] dark:text-white tracking-tight">
              Operator Digital Twin Sign-In
            </h2>
          </div>
        </div>
        <span className="text-[10px] font-mono font-bold uppercase px-2 py-1 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
          Ephemeral Session
        </span>
      </div>

      {/* Explicit Demo / No-Storage Notice */}
      <div className="p-3.5 rounded-xl bg-[#caf0f8]/40 dark:bg-[#020b33]/80 border border-[#90e0ef] dark:border-[#0077b6]/60 text-xs text-[#023e8a] dark:text-[#ade8f4] flex items-start gap-2.5 mb-5 leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-[#0077b6] dark:text-[#48cae4] flex-shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-[#03045e] dark:text-white">
            Demo Access — Enter any basic details to continue; no data is saved.
          </strong>{' '}
          Session state exists only in browser memory and clears automatically on refresh or sign-out.
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="operator-name-input"
            className="text-xs font-bold uppercase tracking-wider text-[#023e8a] dark:text-[#90e0ef] block mb-1.5"
          >
            Operator Name *
          </label>
          <input
            id="operator-name-input"
            type="text"
            value={operatorName}
            maxLength={50}
            onChange={(e) => {
              setOperatorName(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Anirban Sen"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#caf0f8]/25 dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4]"
          />
        </div>

        <div>
          <label
            htmlFor="operator-id-input"
            className="text-xs font-bold uppercase tracking-wider text-[#023e8a] dark:text-[#90e0ef] block mb-1.5"
          >
            Employee ID *
          </label>
          <input
            id="operator-id-input"
            type="text"
            value={employeeId}
            maxLength={24}
            onChange={(e) => {
              setEmployeeId(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. WB-SLDC-402"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#caf0f8]/25 dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-mono font-semibold text-[#03045e] dark:text-[#caf0f8] focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="operator-role-select"
              className="text-xs font-bold uppercase tracking-wider text-[#023e8a] dark:text-[#90e0ef] block mb-1.5 flex items-center gap-1"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#48cae4]" />
              <span>Role (Optional)</span>
            </label>
            <select
              id="operator-role-select"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#caf0f8]/25 dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4]"
            >
              <option value="Grid Shift Engineer">Grid Shift Engineer</option>
              <option value="SLDC Load Dispatcher">SLDC Load Dispatcher</option>
              <option value="Substation Supervisor">Substation Supervisor</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="operator-substation-select"
              className="text-xs font-bold uppercase tracking-wider text-[#023e8a] dark:text-[#90e0ef] block mb-1.5 flex items-center gap-1"
            >
              <Building2 className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#48cae4]" />
              <span>Substation Zone (Optional)</span>
            </label>
            <select
              id="operator-substation-select"
              value={substationScope}
              onChange={(e) => setSubstationScope(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#caf0f8]/25 dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4]"
            >
              <option value="ALL">All 50 WB SCADA Nodes</option>
              {CURATED_SUBSTATIONS.slice(0, 10).map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.pincode})
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
          <button
            type="submit"
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#0077b6] hover:bg-[#023e8a] dark:bg-[#00b4d8] dark:hover:bg-[#48cae4] text-white dark:text-[#03045e] text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <span>Enter SCADA Console</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {onReturnCitizen && (
            <button
              type="button"
              onClick={onReturnCitizen}
              className="py-2.5 px-4 rounded-xl bg-[#caf0f8]/50 dark:bg-[#020b33] hover:bg-[#ade8f4]/70 dark:hover:bg-[#023e8a] text-[#03045e] dark:text-[#caf0f8] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Citizen Portal</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
