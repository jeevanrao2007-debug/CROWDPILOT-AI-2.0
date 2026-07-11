import React, { useState, useEffect, useRef } from "react";
import { Gate, Incident, GateStatus, IncidentSeverity } from "../types/index.js";
import { AlertTriangle, Plus, RotateCcw, ShieldAlert, Sliders, CheckCircle, Activity } from "lucide-react";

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
  // Gate Telemetry Form States
  const [selectedGateId, setSelectedGateId] = useState<string>(gates[0]?.id || "Gate A");
  const [currentCrowd, setCurrentCrowd] = useState<number>(gates[0]?.currentCrowd || 10000);
  const [queueTime, setQueueTime] = useState<number>(gates[0]?.queueTimeMinutes || 20);
  const [gateStatus, setGateStatus] = useState<GateStatus>(gates[0]?.status || GateStatus.OPEN);

  // Incident Form States
  const [incidentGateId, setIncidentGateId] = useState<string>("Gate A");
  const [incidentType, setIncidentType] = useState<string>("Scanner Malfunction");
  const [incidentSeverity, setIncidentSeverity] = useState<IncidentSeverity>(IncidentSeverity.HIGH);
  const [incidentDesc, setIncidentDesc] = useState<string>(
    "Local fiber network disconnection offline. Crowds buffering near checkpoints."
  );

  const [activeTab, setActiveTab] = useState<"telemetry" | "incident" | "active">("telemetry");
  const [autoSimulate, setAutoSimulate] = useState<boolean>(false);
  const autoSimulateRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-simulate: randomly fluctuate gate crowd & queue data to demonstrate live telemetry
  useEffect(() => {
    if (autoSimulate) {
      autoSimulateRef.current = setInterval(() => {
        const openGates = gates.filter(g => g.status !== GateStatus.CLOSED);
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

  const handleGateChange = (gId: string) => {
    setSelectedGateId(gId);
    const gate = gates.find((g) => g.id === gId);
    if (gate) {
      setCurrentCrowd(gate.currentCrowd);
      setQueueTime(gate.queueTimeMinutes);
      setGateStatus(gate.status);
    }
  };

  const submitGateUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateGate(selectedGateId, currentCrowd, queueTime, gateStatus);
  };

  const submitIncidentReport = (e: React.FormEvent) => {
    e.preventDefault();
    onReportIncident(incidentGateId, incidentType, incidentSeverity, incidentDesc);
    // Reset to defaults
    setIncidentType("Scanner Malfunction");
    setIncidentDesc("");
  };

  const activeIncidents = incidents.filter((i) => i.status === "ACTIVE");

  return (
    <div id="telemetry-simulator-panel" className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-1.5 font-sans">
            <Sliders size={16} className="text-emerald-400" />
            Stadium Operations Telemetry Console
          </h3>
          <p className="text-[11px] text-slate-300">Challenge mapping: Stadium Operations, Crowd Management, and Real-Time Decision Support</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Auto-Simulate Live Feeds Toggle */}
          <button
            onClick={() => setAutoSimulate(prev => !prev)}
            id="btn-auto-simulate"
            aria-pressed={autoSimulate}
            aria-label={autoSimulate ? "Stop auto-simulating live telemetry feeds" : "Start auto-simulating live telemetry feeds"}
            className={`flex items-center gap-1.5 text-[10px] px-2.5 py-1.5 rounded-md font-mono border transition-all ${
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
            className="flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-md font-mono text-emerald-400 border border-slate-700 transition-colors"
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
          className={`flex-1 text-center py-2.5 font-medium transition-colors border-b-2 ${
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
          className={`flex-1 text-center py-2.5 font-medium transition-colors border-b-2 ${
            activeTab === "incident"
              ? "border-emerald-500 text-slate-900 bg-white font-semibold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Incident Input
        </button>
        <button
          onClick={() => setActiveTab("active")}
          role="tab"
          aria-selected={activeTab === "active"}
          className={`flex-1 text-center py-2.5 font-medium transition-colors border-b-2 flex justify-center items-center gap-1.5 ${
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
          <form onSubmit={submitGateUpdate} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Select Stadium Gate</label>
              <select
                value={selectedGateId}
                onChange={(e) => handleGateChange(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
              >
                {gates.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.id} - {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                  Supporter Count ({currentCrowd.toLocaleString()})
                </label>
                <input
                  aria-label="Crowd count"
                  type="range"
                  min="500"
                  max="20000"
                  step="250"
                  value={currentCrowd}
                  onChange={(e) => setCurrentCrowd(parseInt(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                  Queue Time ({queueTime}m)
                </label>
                <input
                  aria-label="Queue time in minutes"
                  type="range"
                  min="1"
                  max="75"
                  step="1"
                  value={queueTime}
                  onChange={(e) => setQueueTime(parseInt(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Gate Status</label>
              <div className="grid grid-cols-3 gap-2">
                {Object.values(GateStatus).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setGateStatus(status)}
                    className={`py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                      gateStatus === status
                        ? "bg-slate-900 text-white border-slate-950 shadow-sm"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-2 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1"
            >
              Update Stadium Telemetry
            </button>
          </form>
        )}

        {activeTab === "incident" && (
          <form onSubmit={submitIncidentReport} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">At Gate</label>
                <select
                  value={incidentGateId}
                  onChange={(e) => setIncidentGateId(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none"
                >
                  {gates.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Severity</label>
                <select
                  value={incidentSeverity}
                  onChange={(e) => setIncidentSeverity(e.target.value as IncidentSeverity)}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none"
                >
                  {Object.values(IncidentSeverity).map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Incident Type</label>
              <select
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none"
              >
                <option value="Ticket Scanner Offline">Ticket Scanner Offline</option>
                <option value="Bag Search Bottleneck">Bag Search Bottleneck</option>
                <option value="Concourse Access Hold">Concourse Access Hold</option>
                <option value="Supporter Flare/Clash">Supporter Flare/Clash</option>
                <option value="Medical Emergency">Medical Emergency</option>
                <option value="Power Outage">Power Outage</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Description</label>
              <textarea
                value={incidentDesc}
                onChange={(e) => setIncidentDesc(e.target.value)}
                rows={2}
                required
                placeholder="Describe the operational impact for crowd management decisions..."
                className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs py-2 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1"
            >
              <Plus size={14} />
              Log Real-Time Incident
            </button>
          </form>
        )}

        {activeTab === "active" && (
          <div className="space-y-3">
            {activeIncidents.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs flex flex-col items-center gap-2">
                <CheckCircle size={24} className="text-emerald-500" />
                No active incidents. Real-Time Decision Support queue is clear.
              </div>
            ) : (
              activeIncidents.map((inc) => (
                <div key={inc.id} className="p-3 border border-slate-100 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                  <div className="flex justify-between items-start gap-1 mb-1">
                    <div className="flex items-center gap-1.5">
                      <ShieldAlert
                        size={14}
                        className={
                          inc.severity === IncidentSeverity.CRITICAL || inc.severity === IncidentSeverity.HIGH
                            ? "text-rose-500"
                            : "text-amber-500"
                        }
                      />
                      <span className="text-xs font-bold text-slate-800">{inc.type}</span>
                    </div>
                    <span
                      className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        inc.severity === IncidentSeverity.CRITICAL || inc.severity === IncidentSeverity.HIGH
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {inc.severity}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 mb-2 leading-relaxed">
                    <span className="font-semibold text-slate-800">{inc.gateId}: </span>
                    {inc.description}
                  </p>
                  <div className="flex justify-between items-center">
                    <span className="text-[8px] font-mono text-slate-400">
                      Reported: {new Date(inc.reportedAt).toLocaleTimeString()}
                    </span>
                    <button
                      onClick={() => onResolveIncident(inc.id)}
                      className="text-[9px] bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-2 py-1 rounded font-semibold transition-colors"
                    >
                      Resolve Decision Item
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
export default TelemetrySimulator;




