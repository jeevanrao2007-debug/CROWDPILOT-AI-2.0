import React from "react";
import { Gate, GateStatus, Incident, Route, IncidentStatus } from "../types/index.js";
import { AlertTriangle, CheckCircle, Info } from "lucide-react";

interface InteractiveMapProps {
  gates: Gate[];
  incidents: Incident[];
  activeRoute?: Route | null;
  selectedGateId?: string;
  onGateSelect?: (gateId: string) => void;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  gates,
  incidents,
  activeRoute,
  selectedGateId,
  onGateSelect,
}) => {
  // Define node coordinate lookup for path rendering
  const coordinates: Record<string, { x: number; y: number }> = {
    // Gates
    "Gate A": { x: 250, y: 60 },
    "Gate B": { x: 420, y: 180 },
    "Gate C": { x: 380, y: 320 },
    "Gate D": { x: 250, y: 340 },
    "Gate E": { x: 120, y: 320 },
    "Gate F": { x: 80, y: 180 },

    // External nodes
    "North Metro Station": { x: 250, y: 10 },
    "Rideshare Hub": { x: 250, y: 390 },
    "West Parking Lot": { x: 20, y: 180 },

    // Concourse internal nodes
    "Main Concourse (North)": { x: 250, y: 120 },
    "East Walkway": { x: 350, y: 160 },
    "East Concourse": { x: 330, y: 260 },
    "Lower Bowl Seats (South)": { x: 250, y: 260 },
    "West Supporter Section": { x: 170, y: 220 },
    "Southwest Ramp": { x: 170, y: 280 },
  };

  const getDensityColor = (gate: Gate) => {
    if (gate.status === GateStatus.CLOSED) return "fill-rose-500 stroke-rose-700";
    const density = gate.currentCrowd / gate.capacity;
    if (density >= 0.9 || gate.queueTimeMinutes >= 45) return "fill-rose-500 stroke-rose-600 animate-pulse";
    if (density >= 0.75 || gate.queueTimeMinutes >= 30) return "fill-amber-500 stroke-amber-600";
    return "fill-emerald-500 stroke-emerald-600";
  };

  const getDensityBadge = (gate: Gate) => {
    if (gate.status === GateStatus.CLOSED) return "bg-rose-100 text-rose-800";
    const density = gate.currentCrowd / gate.capacity;
    if (density >= 0.9) return "bg-rose-100 text-rose-800 font-bold";
    if (density >= 0.75) return "bg-amber-100 text-amber-800";
    return "bg-emerald-100 text-emerald-800";
  };

  // Build the SVG path from the active route
  const renderActiveRouteLine = () => {
    if (!activeRoute || !activeRoute.path || activeRoute.path.length < 2) return null;
    
    let pathString = "";
    activeRoute.path.forEach((node, idx) => {
      const coord = coordinates[node];
      if (coord) {
        if (idx === 0) {
          pathString += `M ${coord.x} ${coord.y}`;
        } else {
          pathString += ` L ${coord.x} ${coord.y}`;
        }
      }
    });

    if (!pathString) return null;

    return (
      <g id="map-active-route">
        {/* Glow effect */}
        <path
          d={pathString}
          fill="none"
          className="stroke-sky-400 opacity-40"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Core line */}
        <path
          d={pathString}
          fill="none"
          className="stroke-sky-600 stroke-dasharray-[8,6] animate-[dash_20s_linear_infinite]"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ strokeDasharray: "10, 5" }}
        />
      </g>
    );
  };

  return (
    <div id="interactive-stadium-map" className="relative bg-slate-50 rounded-2xl border border-slate-200 p-4 overflow-hidden flex flex-col items-center">
      <div className="w-full flex justify-between items-center mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
            Stadium Operations + Crowd Management Map
          </h3>
          <p className="text-xs text-slate-500">Challenge mapping: live gate telemetry, crowd density, incidents, and Smart Navigation route overlays</p>
        </div>
        <div className="flex gap-4 text-[10px] font-mono text-slate-600">
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-emerald-500"></span> Normal (&lt;75%)
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-amber-500"></span> Congested (75-90%)
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-rose-500 animate-pulse"></span> Critical (90%+)
          </div>
        </div>
      </div>

      <div className="relative w-full max-w-[500px] aspect-[500/400] bg-white border border-slate-100 rounded-xl shadow-inner p-2">
        <svg
          viewBox="0 0 500 400"
          role="img"
          aria-label="Interactive FIFA World Cup smart stadium map showing crowd management status, incidents, and smart navigation routes"
          className="w-full h-full select-none"
          id="stadium-vector-svg"
        >
          {/* Base Walkway Connections (Background Grid) */}
          <g className="stroke-slate-200 stroke-[2] stroke-dasharray-[2,2]" strokeDasharray="3,3">
            <line x1="250" y1="10" x2="250" y2="60" /> {/* Metro to Gate A */}
            <line x1="250" y1="60" x2="250" y2="120" /> {/* Gate A to North Concourse */}
            
            <line x1="250" y1="120" x2="350" y2="160" /> {/* North Concourse to East Walkway */}
            <line x1="350" y1="160" x2="420" y2="180" /> {/* East Walkway to Gate B */}
            <line x1="420" y1="180" x2="380" y2="320" /> {/* Gate B to Gate C */}
            <line x1="380" y1="320" x2="330" y2="260" /> {/* Gate C to East Concourse */}
            
            <line x1="250" y1="340" x2="250" y2="260" /> {/* Gate D to South Concourse */}
            <line x1="250" y1="390" x2="250" y2="340" /> {/* Rideshare to Gate D */}
            <line x1="250" y1="390" x2="380" y2="320" /> {/* Rideshare to Gate C */}
            
            <line x1="120" y1="320" x2="170" y2="280" /> {/* Gate E to SW Ramp */}
            <line x1="170" y1="280" x2="170" y2="220" /> {/* SW Ramp to West Supporter */}
            <line x1="80" y1="180" x2="170" y2="220" /> {/* Gate F to West Supporter */}
            <line x1="20" y1="180" x2="80" y2="180" /> {/* West Parking to Gate F */}
            <line x1="20" y1="180" x2="120" y2="320" /> {/* West Parking to Gate E */}
            <line x1="250" y1="10" x2="420" y2="180" /> {/* North Metro Station bypass to Gate B */}
          </g>

          {/* Stadium Inner Oval Representation */}
          <ellipse
            cx="250"
            cy="210"
            rx="120"
            ry="75"
            fill="none"
            className="stroke-slate-300 stroke-[4]"
          />
          <ellipse
            cx="250"
            cy="210"
            rx="100"
            ry="60"
            fill="#ecfdf5"
            className="stroke-emerald-200 stroke-[2]"
          />
          <text
            x="250"
            y="215"
            textAnchor="middle"
            className="fill-emerald-800 text-[10px] font-sans font-bold tracking-widest uppercase"
          >
            FIFA Pitch
          </text>

          {/* Dynamic Smart Navigation Path Overlay */}
          {renderActiveRouteLine()}

          {/* Connectors / Walkway Labels */}
          <g className="fill-slate-400 text-[8px] font-mono">
            <text x="256" y="32">Metro Link</text>
            <text x="256" y="375">Transit Hub</text>
            <text x="24" y="172">West Lot</text>
          </g>

          {/* Gate Marker Nodes */}
          {gates.map((gate) => {
            const coord = coordinates[gate.id];
            if (!coord) return null;

            const isSelected = selectedGateId === gate.id;
            const hasActiveIncident = incidents.some(
              (i) => i.gateId === gate.id && i.status === IncidentStatus.ACTIVE
            );

            return (
              <g
                key={gate.id}
                id={`map-gate-node-${gate.id.replace(/\s+/g, "-")}`}
                className="cursor-pointer transition-transform hover:scale-110 focus:outline-none focus:scale-115"
                tabIndex={0}
                role="button"
                aria-label={`Select ${gate.name}, current crowd is ${gate.currentCrowd} of capacity ${gate.capacity}, queue time is ${gate.queueTimeMinutes} minutes.`}
                onClick={() => onGateSelect && onGateSelect(gate.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onGateSelect && onGateSelect(gate.id);
                  }
                }}
              >
                {/* Outer focus selection ring */}
                {isSelected && (
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r="18"
                    fill="none"
                    className="stroke-sky-500 stroke-[2] animate-ping"
                  />
                )}

                {/* Main Node */}
                <circle
                  cx={coord.x}
                  cy={coord.y}
                  r="12"
                  className={`${getDensityColor(gate)} stroke-2`}
                />

                {/* Gate Code Letter (A, B, C...) */}
                <text
                  x={coord.x}
                  y={coord.y + 3}
                  textAnchor="middle"
                  className="fill-white text-[9px] font-bold font-sans"
                >
                  {gate.id.replace("Gate ", "")}
                </text>

                {/* Active Incident Warning Indicator */}
                {hasActiveIncident && (
                  <g transform={`translate(${coord.x + 8}, ${coord.y - 8})`}>
                    <circle cx="0" cy="0" r="6" fill="#ef4444" className="stroke-white stroke-[1]" />
                    <text x="0" y="2.5" textAnchor="middle" fill="white" className="text-[7px] font-bold">!</text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Static Locations (Source & Destinations) */}
          {Object.entries(coordinates)
            .filter(([name]) => !name.startsWith("Gate"))
            .map(([name, coord]) => {
              // Standard labels for endpoints
              const isRouteNode = activeRoute?.path.includes(name);
              return (
                <g key={name} id={`map-location-node-${name.replace(/\s+/g, "-")}`}>
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r="4"
                    className={`${isRouteNode ? "fill-sky-600 scale-125" : "fill-slate-400"} transition-all`}
                  />
                  <text
                    x={coord.x}
                    y={coord.y - 7}
                    textAnchor="middle"
                    className={`${isRouteNode ? "fill-sky-700 font-semibold" : "fill-slate-500"} text-[8px] font-sans`}
                  >
                    {name}
                  </text>
                </g>
              );
            })}
        </svg>
      </div>

      {/* Mini Tooltips and Quick Stats */}
      <div className="w-full mt-4 grid grid-cols-3 gap-2 text-center">
        {gates.slice(0, 3).map((g) => {
          const ratio = Math.round((g.currentCrowd / g.capacity) * 100);
          return (
            <div
              key={g.id}
              onClick={() => onGateSelect && onGateSelect(g.id)}
              className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                selectedGateId === g.id
                  ? "bg-sky-50 border-sky-200"
                  : "bg-white border-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="text-[10px] font-bold text-slate-700">{g.id}</span>
                <span className={`text-[8px] px-1.5 py-0.5 rounded-full ${getDensityBadge(g)}`}>
                  {ratio}%
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono">Queue: {g.queueTimeMinutes}m</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default InteractiveMap;




