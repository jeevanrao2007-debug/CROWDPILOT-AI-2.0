import React, { useState, useEffect, useRef } from "react";
import { Gate, Incident, GateStatus, IncidentSeverity } from "../types/index.js";
import { Sliders, Activity, RotateCcw } from "lucide-react";
import { GateTelemetryForm } from "./GateTelemetryForm.js";
import { IncidentInputForm } from "./IncidentInputForm.js";
import { DecisionQueueList } from "./DecisionQueueList.js";

interface TelemetrySimulatorProps {
  gates: Gate[];
  incidents: Incident[];
  onUpdateGate: (gateId: string, currentCrowd: number, queueTime: number, status: GateStatus) => void;
  onReportIncident: (gateId: string, type: string, severity: IncidentSeverity, description: string) => void;
  onResolveIncident: (incidentId: string) => void;
  onReset: () => void;
}

export const TelemetrySimulator: React.FC<TelemetrySimulatorProps> = ({
  gates,
  incidents,
  onUpdateGate,
  onReportIncident,
  onResolveIncident,
  onReset,
}) => {
  const [activeTab, setActiveTab] = useState<"telemetry" | "incident" | "active">("telemetry");
  const [autoSimulate, setAutoSimulate] = useState<boolean>(false);
  const autoSimulateRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-simulate: randomly fluctuate gate crowd & queue data to demonstrate live telemetry
  useEffect(() => {
    if (autoSimulate) {
      autoSimulateRef.current = setInterval(() => {
        const openGates = gates.filter((g) => g.status !== GateStatus.CLOSED);
        if (openGates.length === 0) return;
        const randomGate = openGates[Math.floor(Math.random() * openGates.length)];
        const fluctuation = Math.floor(Math.random() * 600) - 300; // -300 to +300
        const newCrowd = Math.max(0, Math.min(randomGate.capacity, randomGate.currentCrowd + fluctuation));
        const newQueue = Math.max(0, Math.min(120, randomGate.queueTimeMinutes + Math.floor(Math.random() * 4) - 2));
        onUpdateGate(randomGate.id, newCrowd, newQueue, randomGate.status);
      }, 4000);
    } else {
      if (autoSimulateRef.current) {
        clearInterval(autoSimulateRef.current);
        autoSimulateRef.current = null;
      }
    }
    return () => {
      if (autoSimulateRef.current) clearInterval(autoSimulateRef.current);
    };
  }, [autoSimulate, gates, onUpdateGate]);

  const activeIncidents = incidents.filter((i) => i.status === "ACTIVE");

  return (
    <div id="telemetry-simulator-panel" className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-1.5 font-sans">
            <Sliders size={16} className="text-emerald-400" />
            Stadium Ops — Live Telemetry Console
          </h3>
          <p className="text-[11px] text-slate-300">Tournament organizers and judges simulate real-time operations telemetry to evaluate automated gate overrides and downstream AI reasoning.</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Auto-Simulate Live Feeds Toggle */}
          <button
            onClick={() => setAutoSimulate((prev) => !prev)}
            id="btn-auto-simulate"
            aria-pressed={autoSimulate}
            aria-label={autoSimulate ? "Stop auto-simulating live telemetry feeds" : "Start auto-simulating live telemetry feeds"}
            className={`flex items-center gap-1.5 text-[10px] px-2.5 py-1.5 rounded-md font-mono border transition-all cursor-pointer ${
              autoSimulate
                ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500 animate-pulse"
                : "bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700"
            }`}
            title={autoSimulate ? "Stop auto-simulating live telemetry feeds" : "Start auto-simulating live telemetry feeds"}
          >
            <Activity size={11} />
            {autoSimulate ? "Live" : "Auto-Feed"}
          </button>
          <button
            onClick={onReset}
            id="btn-simulator-reset"
            aria-label="Reset stadium database to World Cup initial seed scenario"
            className="flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-md font-mono text-emerald-400 border border-slate-700 transition-colors cursor-pointer"
            title="Reset database to World Cup initial seed"
          >
            <RotateCcw size={12} />
            Reset Seeds
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-100 bg-slate-50 text-xs" role="tablist" aria-label="Telemetry simulator sections">
        <button
          onClick={() => setActiveTab("telemetry")}
          role="tab"
          aria-selected={activeTab === "telemetry"}
          className={`flex-1 text-center py-2.5 font-medium transition-colors border-b-2 cursor-pointer ${
            activeTab === "telemetry"
              ? "border-emerald-500 text-slate-900 bg-white font-semibold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Crowd Metrics
        </button>
        <button
          onClick={() => setActiveTab("incident")}
          role="tab"
          aria-selected={activeTab === "incident"}
          className={`flex-1 text-center py-2.5 font-medium transition-colors border-b-2 cursor-pointer ${
            activeTab === "incident"
              ? "border-emerald-500 text-slate-900 bg-white font-semibold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Report Incident
        </button>
        <button
          onClick={() => setActiveTab("active")}
          role="tab"
          aria-selected={activeTab === "active"}
          className={`flex-1 text-center py-2.5 font-medium transition-colors border-b-2 flex justify-center items-center gap-1.5 cursor-pointer ${
            activeTab === "active"
              ? "border-emerald-500 text-slate-900 bg-white font-semibold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Decision Queue
          {activeIncidents.length > 0 && (
            <span className="w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center text-[9px] font-bold">
              {activeIncidents.length}
            </span>
          )}
        </button>
      </div>

      {/* Body Content */}
      <div className="p-4 flex-1 overflow-y-auto max-h-[340px]">
        {activeTab === "telemetry" && (
          <GateTelemetryForm gates={gates} onUpdateGate={onUpdateGate} />
        )}

        {activeTab === "incident" && (
          <IncidentInputForm gates={gates} onReportIncident={onReportIncident} />
        )}

        {activeTab === "active" && (
          <DecisionQueueList incidents={incidents} onResolveIncident={onResolveIncident} />
        )}
      </div>
    </div>
  );
};
export default TelemetrySimulator;
