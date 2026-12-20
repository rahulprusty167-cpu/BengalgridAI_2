import { useState, useRef, useEffect, useMemo, memo } from 'react';
import L from 'leaflet';
import {
  MapPin,
  RotateCcw,
  Zap,
  Box
} from 'lucide-react';
import InfoPopover from './InfoPopover';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * TopographicalGridMap
 * Enterprise-grade 2D Geographical SCADA Grid Map using standard Leaflet and CartoDB clean tiles.
 * Color-coded status markers with rich hover pop-up tooltips showing key metrics:
 * Name, Area, Pincode, Status, Voltage, Active Load MW, and Load Ratio.
 */
function TopographicalGridMap({
  gridNodes = [],
  selectedSubstationId,
  onSelectSubstation,
  onStageDR,
  onInspect3D,
  isDark = false
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersRef = useRef({});
  const [filterStatus, setFilterStatus] = useState('ALL'); // 'ALL' | 'CRITICAL' | 'ELEVATED' | 'NORMAL'

  // Filtered nodes
  const visibleNodes = useMemo(() => {
    if (filterStatus === 'ALL') return gridNodes;
    return gridNodes.filter(n => n.status === filterStatus);
  }, [gridNodes, filterStatus]);

  // Find currently selected node
  const selectedNode = useMemo(() => {
    return gridNodes.find(n => n.id === selectedSubstationId) || gridNodes[0];
  }, [gridNodes, selectedSubstationId]);

  // Counts for quick filter pills
  const counts = useMemo(() => {
    return {
      all: gridNodes.length,
      normal: gridNodes.filter(n => n.status === 'NORMAL').length,
      elevated: gridNodes.filter(n => n.status === 'ELEVATED').length,
      critical: gridNodes.filter(n => n.status === 'CRITICAL').length,
    };
  }, [gridNodes]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    // Center on Khardaha / North Kolkata region
    const map = L.map(mapContainerRef.current, {
      center: [22.68, 88.38],
      zoom: 11,
      minZoom: 9,
      maxZoom: 17,
      zoomControl: true,
      attributionControl: false
    });

    // CartoDB Voyager (light) or Dark Matter (dark)
    const tileUrl = isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(map);

    // Subtle attribution in bottom corner
    L.control.attribution({ position: 'bottomright', prefix: '© OpenStreetMap, © CARTO' }).addTo(map);

    mapInstanceRef.current = map;

    let resizeObserver = null;
    if (typeof globalThis.ResizeObserver === 'function') {
      resizeObserver = new globalThis.ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Swap CartoDB tile layer dynamically when dark mode toggles
  useEffect(() => {
    const tileLayer = tileLayerRef.current;
    if (!tileLayer) return;
    const nextUrl = isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    if (tileLayer._url !== nextUrl) {
      tileLayer.setUrl(nextUrl);
    }
  }, [isDark]);

  // Update Markers when visibleNodes or selectedSubstationId changes (theme updates use CSS classes)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear previous markers
    Object.values(markersRef.current).forEach(marker => marker.remove());
    markersRef.current = {};

    visibleNodes.forEach(node => {
      const isSelected = node.id === selectedSubstationId;
      const isCritical = node.status === 'CRITICAL';
      const isElevated = node.status === 'ELEVATED';

      const pinColor = isCritical ? '#dc2626' : isElevated ? '#d97706' : '#059669';
      const statusBg = isCritical ? '#fef2f2' : isElevated ? '#fffbeb' : '#ecfdf5';
      const statusTextColor = isCritical ? '#991b1b' : isElevated ? '#92400e' : '#065f46';
      const ratioClass = isCritical
        ? 'leaflet-tooltip-ratio--critical'
        : isElevated
          ? 'leaflet-tooltip-ratio--elevated'
          : 'leaflet-tooltip-ratio--normal';

      const pinSize = isSelected ? 26 : 18;
      const borderWidth = isSelected ? 3 : 2;
      const dotClass = isSelected ? 'substation-pin-dot substation-pin-dot--selected' : 'substation-pin-dot';

      // Professional flat marker pin
      const icon = L.divIcon({
        className: 'custom-substation-pin',
        html: `
          <div class="${dotClass}" style="
            width: ${pinSize}px;
            height: ${pinSize}px;
            border-radius: 50%;
            background-color: ${pinColor};
            border-width: ${borderWidth}px;
            border-style: solid;
            box-shadow: 0 2px 4px rgba(0,0,0,0.18);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.15s ease;
          ">
            <div style="width: 5px; height: 5px; border-radius: 50%; background-color: #ffffff;"></div>
          </div>
        `,
        iconSize: [pinSize, pinSize],
        iconAnchor: [pinSize / 2, pinSize / 2]
      });

      const marker = L.marker([node.lat, node.lon], { icon }).addTo(map);

      // Clean corporate hover tooltip
      const activeMw = node.active_mw || (node.telemetry && node.telemetry.active_power_mw) || '—';
      const loadPct = node.load_pct || (node.telemetry && node.telemetry.load_percentage) || '—';
      const oilTemp = node.oil_temp_c || (node.telemetry && node.telemetry.transformer_oil_temp_c) || '—';

      const tooltipContent = `
        <div style="padding: 10px 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; min-width: 220px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; gap: 8px;">
            <span class="leaflet-tooltip-title" style="font-size: 13px; font-weight: 700;">${escapeHtml(node.name)}</span>
            <span style="
              font-size: 10px;
              font-weight: 700;
              padding: 2px 6px;
              border-radius: 4px;
              text-transform: uppercase;
              background-color: ${statusBg};
              color: ${statusTextColor};
              border: 1px solid rgba(0,0,0,0.06);
            ">${escapeHtml(node.status)}</span>
          </div>
          <div class="leaflet-tooltip-sub" style="font-size: 11px; margin-bottom: 8px;">
            ${escapeHtml(node.area)} • Pincode ${escapeHtml(node.pincode)} • ${escapeHtml(node.operator)}
          </div>
          <div class="leaflet-tooltip-divider" style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding-top: 8px; font-size: 11px;">
            <div>
              <span class="leaflet-tooltip-sub" style="display: block; font-size: 10px; text-transform: uppercase;">Voltage:</span>
              <strong class="leaflet-tooltip-title" style="font-weight: 600;">${escapeHtml(node.voltage_kv)} kV</strong>
            </div>
            <div>
              <span class="leaflet-tooltip-sub" style="display: block; font-size: 10px; text-transform: uppercase;">Active Load:</span>
              <strong class="leaflet-tooltip-title" style="font-weight: 600;">${escapeHtml(activeMw)} MW</strong>
            </div>
            <div>
              <span class="leaflet-tooltip-sub" style="display: block; font-size: 10px; text-transform: uppercase;">Load Ratio:</span>
              <strong class="${ratioClass}" style="font-weight: 700;">${escapeHtml(loadPct)}%</strong>
            </div>
            <div>
              <span class="leaflet-tooltip-sub" style="display: block; font-size: 10px; text-transform: uppercase;">Oil Temp:</span>
              <strong class="leaflet-tooltip-title" style="font-weight: 600;">${escapeHtml(oilTemp)}°C</strong>
            </div>
          </div>
        </div>
      `;

      marker.bindTooltip(tooltipContent, {
        direction: 'top',
        offset: [0, -10],
        opacity: 1,
        className: 'leaflet-tooltip-enterprise'
      });

      marker.on('click', () => {
        onSelectSubstation(node.id);
      });

      markersRef.current[node.id] = marker;
    });
  }, [visibleNodes, selectedSubstationId, onSelectSubstation]);

  const handleResetView = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([22.68, 88.38], 11, { duration: 0.8 });
    }
  };

  return (
    <div className="bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/50 rounded-xl shadow-card overflow-hidden">
      {/* Map Header Toolbar */}
      <div className="p-4 border-b border-[#90e0ef] dark:border-[#0077b6]/50 bg-[#caf0f8]/30 dark:bg-[#020b33] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-[#caf0f8] dark:bg-[#023e8a] text-[#0077b6] dark:text-[#48cae4] border border-[#90e0ef] dark:border-[#0077b6]">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#03045e] dark:text-white tracking-tight">
              Geospatial Grid Infrastructure Map
            </h3>
            <span className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef]">
              Khardaha, Barrackpore, Salt Lake & Kolkata SCADA Nodes • Interactive 2D View
            </span>
          </div>
        </div>

        {/* Status Filters & Reset Toolbar */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-white dark:bg-[#041247] p-1 rounded-lg border border-[#90e0ef] dark:border-[#0077b6]/60 shadow-sm text-xs gap-0.5">
            <InfoPopover
              title="All Substations"
              description="Displays all 50 West Bengal monitored distribution substations on the map."
              activeMeaning={filterStatus === 'ALL' ? `Active: Showing all ${counts.all} SCADA nodes.` : 'Click to show every substation.'}
              isActive={filterStatus === 'ALL'}
              position="bottom"
              align="left"
            >
              <button
                type="button"
                onClick={() => setFilterStatus('ALL')}
                aria-pressed={filterStatus === 'ALL'}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors border cursor-pointer ${
                  filterStatus === 'ALL'
                    ? 'bg-[#03045e] dark:bg-[#00b4d8] text-white dark:text-[#03045e] border-[#0077b6] dark:border-[#48cae4]'
                    : 'border-transparent text-[#023e8a] dark:text-[#90e0ef] hover:text-[#03045e] dark:hover:text-white'
                }`}
              >
                All ({counts.all})
              </button>
            </InfoPopover>

            <InfoPopover
              title="Normal Status Filter"
              description="Filters map markers to substations with <45% predicted 4-hour thermal outage risk."
              activeMeaning={filterStatus === 'NORMAL' ? `Active: Displaying ${counts.normal} normal-load substations.` : 'Click to isolate normal substations.'}
              isActive={filterStatus === 'NORMAL'}
              position="bottom"
              align="center"
            >
              <button
                type="button"
                onClick={() => setFilterStatus('NORMAL')}
                aria-pressed={filterStatus === 'NORMAL'}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1.5 border cursor-pointer ${
                  filterStatus === 'NORMAL'
                    ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-400/70'
                    : 'border-transparent text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Normal ({counts.normal})
              </button>
            </InfoPopover>

            <InfoPopover
              title="Elevated Stress Filter"
              description="Filters map markers to feeders between 45% and 74% predicted thermal outage risk."
              activeMeaning={filterStatus === 'ELEVATED' ? `Active: Displaying ${counts.elevated} elevated-stress substations.` : 'Click to isolate elevated-stress nodes.'}
              isActive={filterStatus === 'ELEVATED'}
              position="bottom"
              align="center"
            >
              <button
                type="button"
                onClick={() => setFilterStatus('ELEVATED')}
                aria-pressed={filterStatus === 'ELEVATED'}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1.5 border cursor-pointer ${
                  filterStatus === 'ELEVATED'
                    ? 'bg-amber-800 dark:bg-amber-600 text-white border-amber-400/70'
                    : 'border-transparent text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Elevated ({counts.elevated})
              </button>
            </InfoPopover>

            <InfoPopover
              title="Critical Overload Filter"
              description="Filters map markers to feeders at >=75% risk requiring urgent Demand Response relief."
              activeMeaning={filterStatus === 'CRITICAL' ? `Active: Displaying ${counts.critical} critical-risk substations.` : 'Click to isolate critical-risk nodes.'}
              isActive={filterStatus === 'CRITICAL'}
              position="bottom"
              align="right"
            >
              <button
                type="button"
                onClick={() => setFilterStatus('CRITICAL')}
                aria-pressed={filterStatus === 'CRITICAL'}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1.5 border cursor-pointer ${
                  filterStatus === 'CRITICAL'
                    ? 'bg-rose-700 dark:bg-rose-600 text-white border-rose-400/70'
                    : 'border-transparent text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                Critical ({counts.critical})
              </button>
            </InfoPopover>
          </div>

          <button
            onClick={handleResetView}
            aria-label="Reset map bounds to default Kolkata view"
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#041247] border border-[#90e0ef] dark:border-[#0077b6]/60 hover:bg-[#caf0f8]/50 dark:hover:bg-[#023e8a] text-[#03045e] dark:text-[#caf0f8] text-xs font-medium flex items-center gap-1.5 shadow-sm transition-colors"
            title="Reset Map Bounds"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#48cae4]" />
            <span>Reset View</span>
          </button>
        </div>
      </div>

      {/* Map Viewport */}
      <div className="relative w-full h-[520px]">
        <div ref={mapContainerRef} role="region" aria-label="West Bengal 50-Substation Geospatial Map" className="w-full h-full" />

        {visibleNodes.length === 0 && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center pointer-events-none">
            <div className="bg-white/95 dark:bg-[#03045e]/95 px-4 py-3 rounded-xl border border-[#90e0ef] dark:border-[#0077b6] shadow-dropdown text-xs font-semibold text-[#03045e] dark:text-[#caf0f8]">
              No substations match the selected &ldquo;{filterStatus}&rdquo; filter.
            </div>
          </div>
        )}

        {/* Selected Substation Quick Info Overlay Card */}
        {selectedNode && visibleNodes.length > 0 && (
          <div className="absolute bottom-4 left-4 z-[500] max-w-sm bg-white/95 dark:bg-[#03045e]/95 backdrop-blur-md border border-[#90e0ef] dark:border-[#0077b6] rounded-xl p-3.5 shadow-dropdown pointer-events-auto">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <span className="text-[10px] font-bold text-[#0077b6] dark:text-[#48cae4] uppercase tracking-wider block">
                  Active Selection
                </span>
                <h4 className="text-sm font-bold text-[#03045e] dark:text-white">
                  {selectedNode.name}
                </h4>
                <p className="text-xs text-[#023e8a]/80 dark:text-[#90e0ef]">
                  {selectedNode.area} • Pincode {selectedNode.pincode}
                </p>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                selectedNode.status === 'CRITICAL' ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-500/40' :
                selectedNode.status === 'ELEVATED' ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-200 border border-amber-200 dark:border-amber-500/40' :
                'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/40'
              }`}>
                {selectedNode.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-[#0077b6]/40 text-center text-xs">
              <div className="bg-slate-50 dark:bg-[#023e8a]/50 p-1.5 rounded-lg border border-slate-100 dark:border-[#0077b6]/40">
                <span className="text-[10px] text-slate-500 dark:text-[#90e0ef] block">Voltage</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedNode.voltage_kv} kV</span>
              </div>
              <div className="bg-slate-50 dark:bg-[#023e8a]/50 p-1.5 rounded-lg border border-slate-100 dark:border-[#0077b6]/40">
                <span className="text-[10px] text-slate-500 dark:text-[#90e0ef] block">Capacity</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedNode.capacity_mva} MVA</span>
              </div>
              <div className="bg-slate-50 dark:bg-[#023e8a]/50 p-1.5 rounded-lg border border-slate-100 dark:border-[#0077b6]/40">
                <span className="text-[10px] text-slate-500 dark:text-[#90e0ef] block">Load Ratio</span>
                <span className={`font-bold ${
                  selectedNode.status === 'CRITICAL' ? 'text-rose-600 dark:text-rose-300' :
                  selectedNode.status === 'ELEVATED' ? 'text-amber-800 dark:text-amber-300' :
                  'text-emerald-800 dark:text-emerald-300'
                }`}>
                  {selectedNode.load_pct || (selectedNode.telemetry && selectedNode.telemetry.load_percentage)}%
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-2.5">
              {onInspect3D && (
                <button
                  onClick={() => onInspect3D(selectedNode)}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-[#03045e] dark:bg-[#023e8a] hover:bg-[#023e8a] dark:hover:bg-[#0077b6] text-[#90e0ef] dark:text-[#caf0f8] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#0077b6] shadow-sm"
                >
                  <Box className="w-3.5 h-3.5 text-[#48cae4]" />
                  <span>Inspect 3D Twin</span>
                </button>
              )}
              {onStageDR && (
                <button
                  onClick={() => onStageDR(selectedNode)}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-[#0077b6] dark:bg-[#00b4d8] hover:bg-[#023e8a] dark:hover:bg-[#48cae4] text-white dark:text-[#03045e] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Stage DR</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Legend Overlay Card */}
        <div className="absolute top-4 right-4 z-[500] bg-white/95 dark:bg-[#03045e]/95 backdrop-blur-md border border-[#90e0ef] dark:border-[#0077b6] rounded-lg p-2.5 shadow-dropdown text-xs pointer-events-auto">
          <span className="text-[10px] font-bold text-[#023e8a]/80 dark:text-[#90e0ef] uppercase tracking-wider block mb-1.5">
            Status Legend
          </span>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#03045e] dark:text-[#caf0f8]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 ring-2 ring-emerald-100 dark:ring-emerald-500/30" />
              <span>Normal (&lt;45% risk)</span>
            </div>
            <div className="flex items-center gap-2 text-[#03045e] dark:text-[#caf0f8]">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 ring-2 ring-amber-100 dark:ring-amber-500/30" />
              <span>Elevated (45–74% risk)</span>
            </div>
            <div className="flex items-center gap-2 text-[#03045e] dark:text-[#caf0f8]">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-rose-100 dark:ring-rose-500/30" />
              <span>Critical (&ge;75% risk)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(TopographicalGridMap);

