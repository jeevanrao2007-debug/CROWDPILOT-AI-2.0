import React, { useState, useEffect } from "react";
import { Gate, GateStatus } from "../types/index.js";

interface GateTelemetryFormProps {
  gates: Gate[];
  onUpdateGate: (gateId: string, currentCrowd: number, queueTime: number, status: GateStatus) => void;
}

export const GateTelemetryForm: React.FC<GateTelemetryFormProps> = ({ gates, onUpdateGate }) => {
  const [selectedGateId, setSelectedGateId] = useState<string>(gates[0]?.id || "Gate A");
  const [currentCrowd, setCurrentCrowd] = useState<number>(gates[0]?.currentCrowd || 10000);
  const [queueTime, setQueueTime] = useState<number>(gates[0]?.queueTimeMinutes || 20);
  const [gateStatus, setGateStatus] = useState<GateStatus>(gates[0]?.status || GateStatus.OPEN);

  // Sync inputs when selecting a different gate
  useEffect(() => {
    const gate = gates.find((g) => g.id === selectedGateId);
    if (gate) {
      setCurrentCrowd(gate.currentCrowd);
      setQueueTime(gate.queueTimeMinutes);
      setGateStatus(gate.status);
    }
  }, [selectedGateId, gates]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateGate(selectedGateId, currentCrowd, queueTime, gateStatus);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <label htmlFor="telemetry-gate-select" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
          Select Stadium Gate
        </label>
        <select
          id="telemetry-gate-select"
          value={selectedGateId}
          onChange={(e) => setSelectedGateId(e.target.value)}
          className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none bg-white"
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
          <label htmlFor="telemetry-crowd-slider" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
            Supporter Count ({currentCrowd.toLocaleString()})
          </label>
          <input
            id="telemetry-crowd-slider"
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
          <label htmlFor="telemetry-queue-slider" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
            Queue Time ({queueTime}m)
          </label>
          <input
            id="telemetry-queue-slider"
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
        <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
          Gate Status
        </label>
        <div role="group" aria-label="Select gate status" className="grid grid-cols-3 gap-2">
          {Object.values(GateStatus).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={gateStatus === status}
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
        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-2 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1 cursor-pointer"
      >
        Update Stadium Telemetry
      </button>
    </form>
  );
};
export default GateTelemetryForm;
