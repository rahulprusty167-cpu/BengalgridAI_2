import { useState, useEffect } from 'react';
import { IndianRupee, MessageSquare, Send } from 'lucide-react';
import InfoPopover from './InfoPopover';

export default function DemandResponseWidget({ pincode, areaName }) {
  const [selectedTier, setSelectedTier] = useState('B');
  const [phone, setPhone] = useState('');
  const [enrolled, setEnrolled] = useState(false);
  const [smsData, setSmsData] = useState(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setEnrolled(false);
    setSmsData(null);
    setFormError('');
  }, [pincode]);

  const tiers = [
    {
      id: 'A',
      title: 'Tier A: Adjust Thermostat to 26°C',
      kwSaved: 1.2,
      rebate: 18.0,
      description: 'Saves ~1.2 kW • Estimated Bill Credit: ₹18.00'
    },
    {
      id: 'B',
      title: 'Tier B: Defer 1 AC Unit for 2 Hours',
      kwSaved: 2.0,
      rebate: 30.0,
      description: 'Saves ~2.0 kW • Estimated Bill Credit: ₹30.00'
    },
    {
      id: 'C',
      title: 'Tier C: Industrial / MSME Motor Deferral',
      kwSaved: 8.0,
      rebate: 120.0,
      description: 'Saves ~8.0 kW • Estimated Bill Credit: ₹120.00'
    }
  ];

  const handleOptIn = (e) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setFormError('Please enter a valid 10-digit mobile number for the simulated SMS preview.');
      return;
    }
    setFormError('');
    const activeTier = tiers.find(t => t.id === selectedTier) || tiers[1];
    const billCredit = activeTier.kwSaved * 2 * 7.50; // 2 hours @ 7.50/kWh

    setSmsData({
      phone: phone.trim(),
      kwSaved: activeTier.kwSaved,
      rebate: billCredit.toFixed(2),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    setEnrolled(true);
  };

  return (
    <div className="p-5 rounded-xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#caf0f8] dark:bg-[#023e8a] text-[#0077b6] dark:text-[#48cae4] border border-[#90e0ef] dark:border-[#0077b6]">
              <IndianRupee className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold tracking-tight text-[#03045e] dark:text-white">
              Voluntary Demand Response Relief
            </h3>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#caf0f8]/70 dark:bg-[#023e8a] text-[#023e8a] dark:text-[#90e0ef] border border-[#90e0ef] dark:border-[#0077b6] uppercase font-semibold">
            Utility Micro-Rebate
          </span>
        </div>

        <p className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef] mb-3">
          Simulated Peak Demand Management (Demo): Voluntarily defer high-draw cooling between 18:00–20:00 to earn simulated bill credits.
        </p>

        {/* Tier selection */}
        <div className="space-y-2 mb-4">
          {tiers.map((tier) => {
            const isSelected = selectedTier === tier.id;
            return (
              <InfoPopover
                key={tier.id}
                title={`Demand Response Tier ${tier.id}`}
                description={`Voluntary peak curtailment option saving ~${tier.kwSaved} kW between 18:00–20:00.`}
                activeMeaning={isSelected ? `Selected: Simulated credit preview ₹${tier.rebate.toFixed(2)}.` : 'Click to choose this relief tier.'}
                isActive={isSelected}
                position="top"
                align="left"
                wrapperClassName="relative block w-full"
              >
                <label
                  className={`block p-3 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0077b6] dark:border-[#00b4d8] bg-[#caf0f8]/45 dark:bg-[#023e8a]/70 shadow-sm'
                      : 'border-[#90e0ef]/70 dark:border-[#0077b6]/40 bg-[#caf0f8]/15 dark:bg-[#020b33]/70 hover:bg-[#caf0f8]/30 dark:hover:bg-[#023e8a]/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="drTier"
                        value={tier.id}
                        checked={isSelected}
                        onChange={() => setSelectedTier(tier.id)}
                        className="text-[#0077b6] dark:text-[#00b4d8] focus:ring-[#00b4d8] h-3.5 w-3.5 border-[#90e0ef] dark:border-[#0077b6]"
                      />
                      <span className="text-xs font-bold text-[#03045e] dark:text-white">
                        {tier.title}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#0077b6] dark:text-[#48cae4]">
                      ~{tier.kwSaved} kW
                    </span>
                  </div>
                  <p className="text-[11px] text-[#023e8a]/80 dark:text-[#ade8f4]/85 mt-1 pl-5.5 leading-relaxed">
                    {tier.description}
                  </p>
                </label>
              </InfoPopover>
            );
          })}
        </div>

        {/* Opt-In Form */}
        <form onSubmit={handleOptIn} className="space-y-3">
          <div>
            <label className="text-xs uppercase tracking-wider font-semibold text-[#023e8a] dark:text-[#90e0ef] block mb-1">
              Registered Mobile for Automated SMS Credit:
            </label>
            <input
              type="text"
              value={phone}
              maxLength={20}
              onChange={(e) => {
                setPhone(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="+91 98301 44520"
              aria-label="Registered Mobile for Automated SMS Credit"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-mono text-[#03045e] dark:text-[#caf0f8] placeholder:text-[#0096c7]/60 focus:outline-none focus:ring-2 focus:ring-[#00b4d8] focus:border-[#0077b6] dark:focus:border-[#48cae4] transition-all"
            />
            {formError && (
              <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                {formError}
              </p>
            )}
            <p className="text-[11px] text-[#023e8a]/75 dark:text-[#90e0ef]/80 mt-1.5 leading-relaxed">
              By submitting, you agree this is a demo — no real SMS will be sent and your number is not stored.
            </p>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-[#0077b6] hover:bg-[#023e8a] dark:bg-[#00b4d8] dark:hover:bg-[#48cae4] text-white dark:text-[#03045e] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-sm active:scale-[0.99]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Confirm Enrollment & Trigger SMS</span>
          </button>
        </form>
      </div>

      {/* Simulated Utility Dispatch Message */}
      {enrolled && smsData && (
        <div className="mt-4 p-3.5 rounded-lg bg-[#caf0f8]/35 dark:bg-[#023e8a]/50 border border-[#90e0ef] dark:border-[#00b4d8]/50 text-xs text-[#03045e] dark:text-[#caf0f8] font-mono shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-[#023e8a] dark:text-[#90e0ef] mb-2 pb-1.5 border-b border-[#90e0ef] dark:border-[#0077b6]/60 font-sans">
            <span className="flex items-center gap-1 font-bold text-[#03045e] dark:text-white">
              <MessageSquare className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#48cae4]" />
              [DEMO] Grid Relief Program Notification
            </span>
            <span>{smsData.time}</span>
          </div>
          <p className="text-xs text-[#03045e]/90 dark:text-[#caf0f8] leading-relaxed font-sans">
            Thank you. Your voluntary participation for Pincode {pincode} ({areaName}) is confirmed. Please maintain ~{smsData.kwSaved} kW curtailment between 18:00–20:00. A bill rebate credit of <strong className="text-emerald-700 dark:text-emerald-300 font-semibold">₹{smsData.rebate}</strong> has been logged to your consumer ID (simulated, not a real transaction).
          </p>
        </div>
      )}
    </div>
  );
}

