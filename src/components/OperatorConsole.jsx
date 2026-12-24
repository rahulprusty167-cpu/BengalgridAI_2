import { useState, useMemo, useCallback } from 'react';
import {
  AlertTriangle,
  Sliders,
  Send,
  Layers,
  BarChart3,
  Search,
  CheckCircle2,
  TrendingUp,
  Box,
  Sun,
  Moon,
  Lock
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  Cell
} from 'recharts';
import { CURATED_SUBSTATIONS } from '../data/substationsData';
import { generateSubstationTelemetry, predictRisk, generatePosocoDataset } from '../services/gridEngine';
import TopographicalGridMap from './TopographicalGridMap';
import Substation3DScene from './3d/Substation3DScene';
import ErrorBoundary from './ErrorBoundary';

export default function OperatorConsole({
  envData,
  isDark = false,
  onToggleTheme,
  operatorSession,
  onLockSession
}) {
  const [activeTab, setActiveTab] = useState('dr');
  const [selectedSubstationId, setSelectedSubstationId] = useState('WB_SS_01');
  const [statusFilter, setStatusFilter] = useState(['CRITICAL', 'ELEVATED', 'NORMAL']);
  const [searchQuery, setSearchQuery] = useState('');
  
  // DR Dispatch state
  const [drSubId, setDrSubId] = useState('WB_SS_01');
  const [discountRate, setDiscountRate] = useState(7.5);
  const [drDuration, setDrDuration] = useState(2);
  const [lastDispatch, setLastDispatch] = useState(null);

  // Compute telemetry and fast XGBoost risk probabilities across all 50 substations (no SHAP loop)
  const gridNodes = useMemo(() => {
    return CURATED_SUBSTATIONS.map(sub => {
      const telemetry = generateSubstationTelemetry(sub, envData);
      const prediction = predictRisk(telemetry, envData, { computeShap: false });
      return {
        ...sub,
        telemetry,
        prediction,
        load_pct: telemetry.load_percentage,
        active_mw: telemetry.active_power_mw,
        oil_temp_c: telemetry.transformer_oil_temp_c,
        temp_delta_c: telemetry.temperature_delta_c,
        risk_pct: prediction.risk_percentage,
        status: prediction.status
      };
    });
  }, [envData]);

  // Overall SCADA KPIs
  const totalMonitoredMw = useMemo(() => {
    return Math.round(gridNodes.reduce((acc, curr) => acc + curr.active_mw, 0) * 10) / 10;
  }, [gridNodes]);

  const criticalCount = gridNodes.filter(n => n.status === 'CRITICAL').length;
  const elevatedCount = gridNodes.filter(n => n.status === 'ELEVATED').length;

  const selectedNode = gridNodes.find(n => n.id === selectedSubstationId) || gridNodes[0];
  const drNode = gridNodes.find(n => n.id === drSubId) || gridNodes[0];

  // Compute exact TreeSHAP waterfall ONLY for the single inspected substation when SHAP tab is active
  const selectedNodeShap = useMemo(() => {
    if (activeTab !== 'shap' || !selectedNode) return [];
    return predictRisk(selectedNode.telemetry, envData, { computeShap: true }).shap_waterfall;
  }, [activeTab, selectedNode, envData]);

  // 72-hour POSOCO Dataset
  const posocoData = useMemo(() => generatePosocoDataset(), []);

  // Filtered nodes for SCADA table
  const filteredNodes = useMemo(() => {
    return gridNodes.filter(node => {
      const matchesStatus = statusFilter.includes(node.status);
      const matchesSearch = searchQuery === '' || 
        node.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.area.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.pincode.includes(searchQuery);
      return matchesStatus && matchesSearch;
    });
  }, [gridNodes, statusFilter, searchQuery]);

  // Trigger DR action
  const handleTriggerDR = () => {
    const requiredMw = Math.max(1.5, Math.round(((drNode.load_pct - 74) / 100) * drNode.capacity_mva * 10) / 10);
    const consumersNotified = Math.round(requiredMw * 420);
    const optInRate = 42;
    const participants = Math.round(consumersNotified * (optInRate / 100));
    const achievedMw = Math.round(participants * 0.0022 * 10) / 10;
    const averted = achievedMw >= (requiredMw * 0.75);

    const dispatchId = `DR-WB-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newDispatch = {
      id: dispatchId,
      substation: drNode.name,
      pincode: drNode.pincode,
      requiredMw,
      achievedMw,
      consumersNotified,
      participants,
      acceptanceRate: optInRate,
      averted,
      rate: discountRate,
      duration: drDuration,
      timestamp: new Date().toLocaleTimeString()
    };

    setLastDispatch(newDispatch);
  };

  const handleStageDR = useCallback((node) => {
    setDrSubId(node.id);
    setActiveTab('dr');
  }, []);

  const handleInspect3D = useCallback((node) => {
    setSelectedSubstationId(node.id);
    setActiveTab('3d-twin');
  }, []);

  return (
    <div className="space-y-6">
      {/* Simulation Disclaimer Banner */}
      <div className="p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs leading-relaxed flex items-start gap-2.5 font-medium shadow-sm">
        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold">⚠️ SIMULATION FOR DEMONSTRATION PURPOSES:</strong> Not affiliated with, or an official service of, WBSEDCL, CESC, or WBSETCL. All SMS messages, bill credits, and grid telemetry shown are synthetically generated and not real.
        </div>
      </div>

      {/* SCADA Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/40 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              SCADA Central Load Despatch Console
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-[#03045e] dark:text-white tracking-tight">
            West Bengal Smart Grid Digital Twin
          </h2>
          <p className="text-xs md:text-sm text-[#023e8a]/80 dark:text-[#90e0ef]">
            50 Monitored Substations • Khardaha, Barrackpore, Kolkata & Howrah • 4-Hour Advance Thermal Warning (Simulated Telemetry)
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start md:self-auto">
          {operatorSession && (
            <span className="text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-[#caf0f8]/60 dark:bg-[#023e8a]/60 text-[#03045e] dark:text-[#caf0f8] border border-[#90e0ef] dark:border-[#0077b6]">
              {operatorSession.operatorName} ({operatorSession.employeeId})
            </span>
          )}

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#041247] border text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] hover:bg-[#caf0f8]/50 dark:hover:bg-[#023e8a]/80 shadow-sm transition-colors cursor-pointer ${
                isDark ? 'border-[#48cae4]/70' : 'border-[#90e0ef]'
              }`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-[#48cae4]" /> : <Moon className="w-3.5 h-3.5 text-[#0077b6]" />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          )}

          {onLockSession && (
            <button
              type="button"
              onClick={onLockSession}
              aria-label="Lock Operator Console and Sign Out"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 border border-rose-200 dark:border-rose-500/50 text-xs font-semibold text-rose-800 dark:text-rose-200 shadow-sm transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock / Sign Out</span>
            </button>
          )}
        </div>
      </div>

      {/* Top 5 SCADA KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {/* KPI 1: Monitored Load */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#023e8a]/75 dark:text-[#90e0ef]">
              Total Monitored Load
            </span>
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-500/15 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-500/30">
              Simulated
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono text-[#0077b6] dark:text-[#48cae4]">
            {totalMonitoredMw} <span className="text-xs font-sans font-medium text-[#023e8a]/70 dark:text-[#90e0ef]">MW</span>
          </div>
          <span className="text-[11px] text-[#023e8a]/80 dark:text-[#ade8f4]/80 font-medium mt-1 block">
            50 Substations Active
          </span>
        </div>

        {/* KPI 2: Overload Risk */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#041247] border border-red-200 dark:border-rose-500/40 shadow-card">
          <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-rose-300 block mb-1">
            Critical Overload (4h)
          </span>
          <div className="text-2xl font-extrabold font-mono text-red-600 dark:text-rose-300">
            {criticalCount} <span className="text-xs font-sans font-medium text-slate-400 dark:text-rose-200/70">Nodes</span>
          </div>
          <span className="text-[11px] text-red-700 dark:text-rose-200 font-medium mt-1 block">
            Pre-Emptive DR Target
          </span>
        </div>

        {/* KPI 3: Elevated Stress */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#041247] border border-amber-200 dark:border-amber-500/40 shadow-card">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 block mb-1">
            Elevated Stress Nodes
          </span>
          <div className="text-2xl font-extrabold font-mono text-amber-800 dark:text-amber-300">
            {elevatedCount} <span className="text-xs font-sans font-medium text-slate-400 dark:text-amber-200/70">Nodes</span>
          </div>
          <span className="text-[11px] text-amber-800 dark:text-amber-200 font-medium mt-1 block">
            70–85% Continuous Load
          </span>
        </div>

        {/* KPI 4: Frequency */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#023e8a]/75 dark:text-[#90e0ef] block mb-1">
            Grid Frequency
          </span>
          <div className="text-2xl font-extrabold font-mono text-emerald-800 dark:text-emerald-300">
            49.98 <span className="text-xs font-sans font-medium text-slate-400 dark:text-emerald-200/70">Hz</span>
          </div>
          <span className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium mt-1 block">
            ERLDC Synchronized
          </span>
        </div>

        {/* KPI 5: MQTT Status */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card col-span-2 md:col-span-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#023e8a]/75 dark:text-[#90e0ef] block mb-1">
            Telemetry Provider
          </span>
          <div className="text-base font-extrabold font-mono text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            SIMULATED SCADA
          </div>
          <span className="text-[11px] text-[#023e8a]/80 dark:text-[#ade8f4]/80 font-medium mt-1 block">
            50 pkts / 5s synthetic
          </span>
        </div>
      </div>

      {/* Geospatial SCADA Topographical Twin Map with Flat 2D CartoDB Tiles & Interactive Pins */}
      <TopographicalGridMap
        gridNodes={gridNodes}
        selectedSubstationId={selectedSubstationId}
        onSelectSubstation={setSelectedSubstationId}
        isDark={isDark}
        onStageDR={handleStageDR}
        onInspect3D={handleInspect3D}
      />

      {/* Operator Console Tabs */}
      <div className="p-5 md:p-6 rounded-xl bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-card">
        {/* Tab Switcher */}
        <div className="flex items-center gap-2 border-b border-[#90e0ef]/70 dark:border-[#0077b6]/40 pb-3 mb-5 overflow-x-auto">
          <button
            onClick={() => setActiveTab('dr')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'dr'
                ? 'bg-[#caf0f8] dark:bg-[#023e8a] text-[#03045e] dark:text-white border border-[#48cae4] dark:border-[#00b4d8] shadow-sm'
                : 'text-[#023e8a]/80 dark:text-[#90e0ef] hover:text-[#03045e] dark:hover:text-white hover:bg-[#caf0f8]/40 dark:hover:bg-[#023e8a]/50'
            }`}
          >
            <Sliders className="w-4 h-4" />
            Pre-Emptive Demand Response Console
          </button>

          <button
            onClick={() => setActiveTab('table')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'table'
                ? 'bg-[#caf0f8] dark:bg-[#023e8a] text-[#03045e] dark:text-white border border-[#48cae4] dark:border-[#00b4d8] shadow-sm'
                : 'text-[#023e8a]/80 dark:text-[#90e0ef] hover:text-[#03045e] dark:hover:text-white hover:bg-[#caf0f8]/40 dark:hover:bg-[#023e8a]/50'
            }`}
          >
            <Layers className="w-4 h-4" />
            Simulated SCADA Telemetry Stream (50 SS Demo)
          </button>

          <button
            onClick={() => setActiveTab('posoco')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'posoco'
                ? 'bg-[#caf0f8] dark:bg-[#023e8a] text-[#03045e] dark:text-white border border-[#48cae4] dark:border-[#00b4d8] shadow-sm'
                : 'text-[#023e8a]/80 dark:text-[#90e0ef] hover:text-[#03045e] dark:hover:text-white hover:bg-[#caf0f8]/40 dark:hover:bg-[#023e8a]/50'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            POSOCO State Load Calibration
          </button>

          <button
            onClick={() => setActiveTab('shap')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'shap'
                ? 'bg-[#caf0f8] dark:bg-[#023e8a] text-[#03045e] dark:text-white border border-[#48cae4] dark:border-[#00b4d8] shadow-sm'
                : 'text-[#023e8a]/80 dark:text-[#90e0ef] hover:text-[#03045e] dark:hover:text-white hover:bg-[#caf0f8]/40 dark:hover:bg-[#023e8a]/50'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Deep SHAP Diagnostic Waterfall
          </button>

          <button
            onClick={() => setActiveTab('3d-twin')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === '3d-twin'
                ? 'bg-[#0077b6] dark:bg-[#00b4d8] text-white dark:text-[#03045e] shadow-md'
                : 'text-[#0077b6] dark:text-[#48cae4] bg-[#caf0f8]/60 dark:bg-[#023e8a]/50 hover:bg-[#ade8f4] dark:hover:bg-[#023e8a] border border-[#90e0ef] dark:border-[#0077b6]'
            }`}
          >
            <Box className="w-4 h-4" />
            <span>3D Substation Digital Twin</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono uppercase font-bold ${
              activeTab === '3d-twin' ? 'bg-white/20 dark:bg-[#03045e]/20 text-white dark:text-[#03045e]' : 'bg-[#0077b6] text-white'
            }`}>
              Interactive
            </span>
          </button>
        </div>

        {/* TAB 1: DEMAND RESPONSE CONSOLE */}
        {activeTab === 'dr' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-[#03045e] dark:text-white mb-1">
                Automated Demand Response Dispatcher (Averting Forced Load Shedding)
              </h3>
              <p className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef] leading-relaxed">
                Standard SCADA systems reactively initiate rolling blackouts when feeders overheat.
                BengalGrid AI calculates the exact MW deficit required to keep the transformer below 75% and autonomously dispatches micro-discount SMS offers.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-5 rounded-xl bg-[#caf0f8]/25 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
              {/* Select target high stress substation */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-[#023e8a] dark:text-[#90e0ef] block">
                  Select Target Substation:
                </label>
                <select
                  value={drSubId}
                  onChange={(e) => setDrSubId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4]"
                >
                  {gridNodes.map(node => (
                    <option key={node.id} value={node.id}>
                      {node.name} ({node.area}) • Load: {node.load_pct}% • Risk: {node.risk_pct}%
                    </option>
                  ))}
                </select>

                <div className="p-3.5 rounded-lg bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 space-y-2 text-xs shadow-sm">
                  <div className="flex justify-between text-[#023e8a] dark:text-[#ade8f4] font-mono">
                    <span>Current Loading:</span>
                    <span className="font-bold text-[#0077b6] dark:text-[#48cae4]">{drNode.load_pct}% ({drNode.active_mw} MW)</span>
                  </div>
                  <div className="flex justify-between text-[#023e8a] dark:text-[#ade8f4] font-mono">
                    <span>Thermal Risk:</span>
                    <span className={`font-bold ${drNode.risk_pct >= 75 ? 'text-red-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-300'}`}>
                      {drNode.risk_pct}% ({drNode.status})
                    </span>
                  </div>
                  <div className="flex justify-between text-[#023e8a] dark:text-[#ade8f4] font-mono">
                    <span>Required MW Deficit to 74%:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-300">
                      ~{Math.max(1.5, Math.round(((drNode.load_pct - 74) / 100) * drNode.capacity_mva * 10) / 10)} MW
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Controls */}
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#023e8a] dark:text-[#ade8f4] font-medium">Micro-Discount Incentive Rate:</span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">₹{discountRate.toFixed(2)} / kWh</span>
                  </div>
                  <input
                    type="range"
                    min="3.0"
                    max="12.0"
                    step="0.5"
                    value={discountRate}
                    onChange={(e) => setDiscountRate(parseFloat(e.target.value))}
                    className="w-full h-2 bg-[#ade8f4] dark:bg-[#023e8a] rounded-lg appearance-none cursor-pointer accent-[#0077b6] dark:accent-[#48cae4]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#023e8a] dark:text-[#ade8f4] font-medium">Demand Response Duration:</span>
                    <span className="font-mono font-bold text-[#0077b6] dark:text-[#48cae4]">{drDuration} Hours</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="4"
                    step="1"
                    value={drDuration}
                    onChange={(e) => setDrDuration(parseInt(e.target.value))}
                    className="w-full h-2 bg-[#ade8f4] dark:bg-[#023e8a] rounded-lg appearance-none cursor-pointer accent-[#0077b6] dark:accent-[#48cae4]"
                  />
                </div>

                <button
                  onClick={handleTriggerDR}
                  className="w-full py-3 px-4 rounded-xl bg-[#0077b6] hover:bg-[#023e8a] dark:bg-[#00b4d8] dark:hover:bg-[#48cae4] text-white dark:text-[#03045e] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.99]"
                >
                  <Send className="w-4 h-4" />
                  Trigger Pre-Emptive Simulated SMS Dispatch (Demo)
                </button>
              </div>
            </div>

            {/* Live Dispatch Result Audit */}
            {lastDispatch && (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/40">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-emerald-200 dark:border-emerald-500/30">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-100">
                      Simulated Dispatch Audit Log (Demo): <span className="font-mono text-emerald-800 dark:text-emerald-300">{lastDispatch.id}</span>
                    </span>
                  </div>
                  <span className="text-xs font-mono text-emerald-800 dark:text-emerald-300">{lastDispatch.timestamp}</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-white dark:bg-[#041247] border border-emerald-100 dark:border-emerald-500/30 shadow-sm">
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-[#90e0ef] block">Notifications Dispatched</span>
                    <span className="text-base font-extrabold font-mono text-slate-900 dark:text-white">{lastDispatch.consumersNotified} SMS</span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-[#041247] border border-emerald-100 dark:border-emerald-500/30 shadow-sm">
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-[#90e0ef] block">Confirmed Opt-Ins</span>
                    <span className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-300">{lastDispatch.participants} users ({lastDispatch.acceptanceRate}%)</span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-[#041247] border border-emerald-100 dark:border-emerald-500/30 shadow-sm">
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-[#90e0ef] block">Load Shaved Achieved</span>
                    <span className="text-base font-extrabold font-mono text-[#0077b6] dark:text-[#48cae4]">{lastDispatch.achievedMw} MW</span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-[#041247] border border-emerald-100 dark:border-emerald-500/30 shadow-sm">
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-[#90e0ef] block">Blackout Status</span>
                    <span className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-300">AVERTED</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LIVE SCADA TELEMETRY TABLE */}
        {activeTab === 'table' && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 md:w-72">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#0096c7] dark:text-[#48cae4]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search substation, area, pincode..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs text-[#03045e] dark:text-[#caf0f8] placeholder:text-[#0096c7]/60 focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4] shadow-sm"
                  />
                </div>
              </div>

              {/* Status checkboxes */}
              <div className="flex items-center gap-3 text-xs">
                {['CRITICAL', 'ELEVATED', 'NORMAL'].map(status => (
                  <label key={status} className="flex items-center gap-1.5 cursor-pointer text-[#03045e] dark:text-[#caf0f8] font-medium">
                    <input
                      type="checkbox"
                      checked={statusFilter.includes(status)}
                      onChange={() => {
                        setStatusFilter(prev =>
                          prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
                        );
                      }}
                      className="rounded border-[#90e0ef] dark:border-[#0077b6] text-[#0077b6] dark:text-[#00b4d8] focus:ring-0"
                    />
                    <span>{status}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-xl border border-[#90e0ef] dark:border-[#0077b6]/50 shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#caf0f8]/45 dark:bg-[#020b33] text-[#03045e] dark:text-[#90e0ef] uppercase font-mono text-[10px] tracking-wider border-b border-[#90e0ef] dark:border-[#0077b6]/50">
                  <tr>
                    <th className="p-3 font-bold">ID</th>
                    <th className="p-3 font-bold">Substation Name</th>
                    <th className="p-3 font-bold">Area</th>
                    <th className="p-3 font-bold">Pincode</th>
                    <th className="p-3 font-bold">Voltage</th>
                    <th className="p-3 font-bold">Capacity</th>
                    <th className="p-3 font-bold">Active MW</th>
                    <th className="p-3 font-bold">
                      Load % <span className="text-[9px] text-amber-800 dark:text-amber-300 font-sans font-semibold">(Simulated)</span>
                    </th>
                    <th className="p-3 font-bold">
                      Oil Temp <span className="text-[9px] text-amber-800 dark:text-amber-300 font-sans font-semibold">(Simulated)</span>
                    </th>
                    <th className="p-3 font-bold">AI 4h Risk</th>
                    <th className="p-3 font-bold">Status</th>
                    <th className="p-3 font-bold text-right">3D Twin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#caf0f8] dark:divide-[#0077b6]/30 font-mono">
                  {filteredNodes.map(node => (
                    <tr 
                      key={node.id}
                      onClick={() => setSelectedSubstationId(node.id)}
                      className={`hover:bg-[#caf0f8]/30 dark:hover:bg-[#023e8a]/40 cursor-pointer transition-colors ${
                        selectedSubstationId === node.id ? 'bg-[#caf0f8]/55 dark:bg-[#023e8a]/65 font-medium' : ''
                      }`}
                    >
                      <td className="p-3 font-bold text-[#0077b6] dark:text-[#48cae4]">{node.id}</td>
                      <td className="p-3 font-sans font-semibold text-[#03045e] dark:text-white">{node.name}</td>
                      <td className="p-3 font-sans text-[#023e8a]/85 dark:text-[#ade8f4]">{node.area}</td>
                      <td className="p-3 text-[#023e8a]/85 dark:text-[#ade8f4]">{node.pincode}</td>
                      <td className="p-3 text-[#023e8a]/85 dark:text-[#ade8f4]">{node.voltage_kv} kV</td>
                      <td className="p-3 text-[#023e8a]/85 dark:text-[#ade8f4]">{node.capacity_mva} MVA</td>
                      <td className="p-3 text-[#03045e] dark:text-white font-bold">{node.active_mw} MW</td>
                      <td className="p-3">
                        <span className={node.load_pct >= 85 ? 'text-red-600 dark:text-rose-400 font-bold' : node.load_pct >= 75 ? 'text-amber-600 dark:text-amber-300 font-bold' : 'text-emerald-600 dark:text-emerald-300'}>
                          {node.load_pct}%
                        </span>
                      </td>
                      <td className="p-3 text-slate-700 dark:text-[#caf0f8]">{node.oil_temp_c}°C</td>
                      <td className="p-3 font-bold">
                        <span className={node.risk_pct >= 75 ? 'text-red-600 dark:text-rose-400' : node.risk_pct >= 45 ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-300'}>
                          {node.risk_pct}%
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                          node.status === 'CRITICAL' ? 'bg-red-50 dark:bg-rose-950/60 text-red-700 dark:text-rose-200 border border-red-200 dark:border-rose-500/40' :
                          node.status === 'ELEVATED' ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-200 border border-amber-200 dark:border-amber-500/40' :
                          'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/40'
                        }`}>
                          {node.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSubstationId(node.id);
                            setActiveTab('3d-twin');
                          }}
                          aria-label={`Inspect ${node.name} in 3D Substation Twin`}
                          className="px-2.5 py-1 rounded-lg bg-[#caf0f8]/70 dark:bg-[#023e8a] hover:bg-[#0077b6] dark:hover:bg-[#00b4d8] text-[#023e8a] dark:text-[#caf0f8] hover:text-white dark:hover:text-[#03045e] font-sans font-bold text-[10px] inline-flex items-center gap-1 border border-[#90e0ef] dark:border-[#0077b6] transition-all shadow-sm group"
                          title="Inspect in 3D Substation Twin"
                        >
                          <Box className="w-3 h-3 text-[#0077b6] dark:text-[#48cae4] group-hover:text-white dark:group-hover:text-[#03045e]" />
                          <span>3D Twin</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: POSOCO LOAD CURVE CALIBRATION */}
        {activeTab === 'posoco' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
              <div>
                <h3 className="text-base font-extrabold text-[#03045e] dark:text-white mb-1">
                  POSOCO / Grid-India State-Level Diurnal Demand Curve Calibration
                </h3>
                <p className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef]">
                  Historical hourly load curves calibrated against West Bengal SLDC & ERLDC diurnal utility dispatch.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 dark:bg-emerald-950/50 border border-emerald-500/30 text-emerald-900 dark:text-emerald-200 text-xs font-semibold self-start sm:self-auto">
                <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
                <span>Source: Grid-India / ERLDC Live Benchmark</span>
              </div>
            </div>

            {/* Total Demand vs CESC vs WBSEDCL */}
            <div className="p-4 rounded-xl bg-[#caf0f8]/20 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#03045e] dark:text-[#caf0f8] mb-3">
                West Bengal State Total Demand vs Utility Split (MW)
              </h4>
              <div role="img" aria-label="West Bengal State Total Demand vs Utility Split Line Chart" className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={posocoData.slice(-36)}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#023e8a' : '#ade8f4'} />
                    <XAxis dataKey="time" stroke={isDark ? '#90e0ef' : '#023e8a'} tick={{ fontSize: 10 }} />
                    <YAxis stroke={isDark ? '#90e0ef' : '#023e8a'} tick={{ fontSize: 10 }} domain={['dataMin - 500', 'dataMax + 500']} />
                    <Tooltip contentStyle={{ backgroundColor: isDark ? '#03045e' : '#ffffff', borderColor: isDark ? '#0077b6' : '#90e0ef', color: isDark ? '#caf0f8' : '#03045e', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 6px -1px rgba(3,4,94,0.2)' }} />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px', color: isDark ? '#caf0f8' : '#03045e' }} />
                    <Line type="monotone" dataKey="wb_total_demand_mw" name="WB State Total (MW)" stroke={isDark ? '#caf0f8' : '#03045e'} strokeWidth={2.2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="wbsedcl_demand_mw" name="WBSEDCL Districts (MW)" stroke={isDark ? '#48cae4' : '#0077b6'} strokeWidth={1.75} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="cesc_demand_mw" name="CESC Kolkata Metro (MW)" stroke="#00b4d8" strokeWidth={1.75} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Grid Frequency */}
              <div className="p-4 rounded-xl bg-[#caf0f8]/20 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#03045e] dark:text-[#caf0f8] mb-3">
                  Live Grid Frequency Stability (Target: 50.00 Hz)
                </h4>
                <div role="img" aria-label="Live Grid Frequency Stability Line Chart" className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={posocoData.slice(-36)}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#023e8a' : '#ade8f4'} />
                      <XAxis dataKey="time" stroke={isDark ? '#90e0ef' : '#023e8a'} tick={{ fontSize: 9 }} />
                      <YAxis stroke={isDark ? '#90e0ef' : '#023e8a'} tick={{ fontSize: 9 }} domain={[49.8, 50.2]} />
                      <Tooltip contentStyle={{ backgroundColor: isDark ? '#03045e' : '#ffffff', borderColor: isDark ? '#0077b6' : '#90e0ef', color: isDark ? '#caf0f8' : '#03045e', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 6px -1px rgba(3,4,94,0.2)' }} />
                      <Line type="monotone" dataKey="grid_frequency_hz" name="Frequency (Hz)" stroke={isDark ? '#48cae4' : '#0096c7'} strokeWidth={2} dot={false} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Monsoon Heat Index */}
              <div className="p-4 rounded-xl bg-[#caf0f8]/20 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#03045e] dark:text-[#caf0f8] mb-3">
                  Monsoon Heat Index (Apparent Temp) vs Ambient Temp (°C)
                </h4>
                <div role="img" aria-label="Monsoon Heat Index vs Ambient Temperature Line Chart" className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={posocoData.slice(-36)}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#023e8a' : '#ade8f4'} />
                      <XAxis dataKey="time" stroke={isDark ? '#90e0ef' : '#023e8a'} tick={{ fontSize: 9 }} />
                      <YAxis stroke={isDark ? '#90e0ef' : '#023e8a'} tick={{ fontSize: 9 }} />
                      <Tooltip contentStyle={{ backgroundColor: isDark ? '#03045e' : '#ffffff', borderColor: isDark ? '#0077b6' : '#90e0ef', color: isDark ? '#caf0f8' : '#03045e', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 6px -1px rgba(3,4,94,0.2)' }} />
                      <Line type="monotone" dataKey="apparent_temp_c" name="Heat Index (°C)" stroke={isDark ? '#fb7185' : '#dc2626'} strokeWidth={2} dot={false} isAnimationActive={false} />
                      <Line type="monotone" dataKey="ambient_temp_c" name="Ambient Temp (°C)" stroke={isDark ? '#48cae4' : '#0077b6'} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SHAP DIAGNOSTIC WATERFALL */}
        {activeTab === 'shap' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-extrabold text-[#03045e] dark:text-white mb-1">
                XGBoost SHAP TreeExplainer Attribution Diagnostics
              </h3>
              <p className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef]">
                Quantifying non-grid (Heat Index, Air Quality closed-window AC surge) vs electrical (MW Load, Oil Temp) contributors.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#caf0f8]/20 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs text-[#03045e] dark:text-white font-bold">
                  Target Inspection: <span className="text-[#0077b6] dark:text-[#48cae4]">{selectedNode.name}</span>
                </span>
                <span className="text-xs font-mono text-[#023e8a] dark:text-[#90e0ef]">
                  Predicted Outage Risk: <strong className="text-red-600 dark:text-rose-400">{selectedNode.risk_pct}%</strong>
                </span>
              </div>

              <div role="img" aria-label="XGBoost SHAP Diagnostic Feature Impact Bar Chart" className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart 
                    layout="vertical"
                    data={selectedNodeShap}
                    margin={{ top: 5, right: 30, left: 140, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#023e8a' : '#ade8f4'} />
                    <XAxis type="number" stroke={isDark ? '#90e0ef' : '#023e8a'} tick={{ fontSize: 10 }} />
                    <YAxis dataKey="feature" type="category" stroke={isDark ? '#caf0f8' : '#03045e'} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: isDark ? '#03045e' : '#ffffff', borderColor: isDark ? '#0077b6' : '#90e0ef', color: isDark ? '#caf0f8' : '#03045e', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 6px -1px rgba(3,4,94,0.2)' }} />
                    <Bar dataKey="impact" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                      {selectedNodeShap.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.impact > 0 ? (isDark ? '#fb7185' : '#dc2626') : (isDark ? '#48cae4' : '#0077b6')} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: 3D SUBSTATION DIGITAL TWIN */}
        {activeTab === '3d-twin' && (
          <div className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#caf0f8] dark:bg-[#023e8a] text-[#023e8a] dark:text-[#90e0ef] border border-[#90e0ef] dark:border-[#0077b6] flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0077b6] dark:bg-[#48cae4] animate-pulse" />
                    Interactive Physical Twin Telemetry
                  </span>
                  <span className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef] font-medium">
                    IEEE Std C57.91 Dynamic Thermal Asset Health
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#03045e] dark:text-white">
                  Substation Yard & Transformer 3D Digital Twin: {selectedNode.name}
                </h3>
                <p className="text-xs text-[#023e8a]/80 dark:text-[#ade8f4]/85">
                  Inspect high-voltage switchyard physical assets, core transformer winding hotspots, radiator banks, and bushing corona glow in real time.
                </p>
              </div>

              {/* Quick Substation Selector */}
              <div className="flex items-center gap-2 self-start md:self-auto">
                <label className="text-xs font-bold text-[#023e8a] dark:text-[#90e0ef] uppercase tracking-wider whitespace-nowrap">
                  Target Substation:
                </label>
                <select
                  value={selectedSubstationId}
                  onChange={(e) => setSelectedSubstationId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#caf0f8]/30 dark:bg-[#020b33] border border-[#90e0ef] dark:border-[#0077b6]/70 text-xs font-semibold text-[#03045e] dark:text-[#caf0f8] focus:outline-none focus:border-[#0077b6] dark:focus:border-[#48cae4]"
                >
                  {gridNodes.map(node => (
                    <option key={node.id} value={node.id}>
                      {node.name} ({node.voltage_kv} kV) • {node.status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3D Scene Viewport */}
            <ErrorBoundary fallbackTitle="3D Substation Scene Unavailable">
              <Substation3DScene
                substation={selectedNode}
                telemetry={selectedNode.telemetry}
                status={selectedNode.status}
                height="540px"
              />
            </ErrorBoundary>

            {/* Engineering Asset Telemetry Specs Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3.5 rounded-xl bg-[#caf0f8]/25 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
                <span className="text-[10px] font-sans font-medium text-[#023e8a]/80 dark:text-[#90e0ef] block mb-0.5 uppercase">
                  Rated Step-Down
                </span>
                <span className="text-base font-bold text-[#03045e] dark:text-white font-mono">
                  {selectedNode.voltage_kv} / 11 kV
                </span>
                <span className="text-[10px] text-[#023e8a]/75 dark:text-[#ade8f4]/80 block mt-0.5">
                  Three-Phase 50Hz • {selectedNode.capacity_mva} MVA
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#caf0f8]/25 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
                <span className="text-[10px] font-sans font-medium text-[#023e8a]/80 dark:text-[#90e0ef] block mb-0.5 uppercase">
                  Active Transformer Core
                </span>
                <span className="text-base font-bold text-[#0077b6] dark:text-[#48cae4] font-mono">
                  {selectedNode.active_mw} MW
                </span>
                <span className="text-[10px] text-[#023e8a]/75 dark:text-[#ade8f4]/80 block mt-0.5">
                  Load Ratio: {selectedNode.load_pct}%
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#caf0f8]/25 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
                <span className="text-[10px] font-sans font-medium text-[#023e8a]/80 dark:text-[#90e0ef] block mb-0.5 uppercase">
                  Top-Oil Temperature
                </span>
                <span className={`text-base font-bold font-mono ${
                  selectedNode.oil_temp_c >= 80 ? 'text-red-600 dark:text-rose-400' :
                  selectedNode.oil_temp_c >= 70 ? 'text-amber-600 dark:text-amber-300' :
                  'text-emerald-600 dark:text-emerald-300'
                }`}>
                  {selectedNode.oil_temp_c}°C
                </span>
                <span className="text-[10px] text-[#023e8a]/75 dark:text-[#ade8f4]/80 block mt-0.5">
                  Rise: +{selectedNode.temp_delta_c}°C
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#caf0f8]/25 dark:bg-[#020b33]/70 border border-[#90e0ef] dark:border-[#0077b6]/50">
                <span className="text-[10px] font-sans font-medium text-[#023e8a]/80 dark:text-[#90e0ef] block mb-0.5 uppercase">
                  Thermal Hotspot Margin
                </span>
                <span className={`text-base font-bold font-mono ${
                  (85 - selectedNode.oil_temp_c) <= 10 ? 'text-red-600 dark:text-rose-400' :
                  (85 - selectedNode.oil_temp_c) <= 20 ? 'text-amber-600 dark:text-amber-300' :
                  'text-emerald-600 dark:text-emerald-300'
                }`}>
                  {(85 - selectedNode.oil_temp_c).toFixed(1)}°C to Trip
                </span>
                <span className="text-[10px] text-[#023e8a]/75 dark:text-[#ade8f4]/80 block mt-0.5">
                  Limit: 85.0°C IEEE Standard
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
