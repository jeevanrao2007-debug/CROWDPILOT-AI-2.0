import React, { useState } from "react";
import { Gate, IncidentSeverity } from "../types/index.js";
import { Plus } from "lucide-react";

interface IncidentInputFormProps {
  gates: Gate[];
  onReportIncident: (gateId: string, type: string, severity: IncidentSeverity, description: string) => void;
}

export const IncidentInputForm: React.FC<IncidentInputFormProps> = ({ gates, onReportIncident }) => {
  const [incidentGateId, setIncidentGateId] = useState<string>("Gate A");
  const [incidentType, setIncidentType] = useState<string>("Scanner Malfunction");
  const [incidentSeverity, setIncidentSeverity] = useState<IncidentSeverity>(IncidentSeverity.HIGH);
  const [incidentDesc, setIncidentDesc] = useState<string>(
    "Local fiber network disconnection offline. Crowds buffering near checkpoints."
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onReportIncident(incidentGateId, incidentType, incidentSeverity, incidentDesc);
    setIncidentType("Scanner Offline");
    setIncidentDesc("");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="incident-gate-select" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
            At Gate
          </label>
          <select
            id="incident-gate-select"
            value={incidentGateId}
            onChange={(e) => setIncidentGateId(e.target.value)}
            className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none bg-white"
          >
            {gates.map((g) => (
              <option key={g.id} value={g.id}>
                {g.id}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="incident-severity-select" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
            Severity
          </label>
          <select
            id="incident-severity-select"
            value={incidentSeverity}
            onChange={(e) => setIncidentSeverity(e.target.value as IncidentSeverity)}
            className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none bg-white"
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
        <label htmlFor="incident-type-select" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
          Incident Type
        </label>
        <select
          id="incident-type-select"
          value={incidentType}
          onChange={(e) => setIncidentType(e.target.value)}
          className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none bg-white"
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
        <label htmlFor="incident-desc-textarea" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
          Description
        </label>
        <textarea
          id="incident-desc-textarea"
          value={incidentDesc}
          onChange={(e) => setIncidentDesc(e.target.value)}
          rows={2}
          required
          placeholder="Describe the operational impact for crowd management decisions..."
          className="w-full text-xs rounded-lg border border-slate-200 p-2 focus:border-emerald-500 focus:outline-none bg-white"
        />
      </div>

      <button
        type="submit"
        className="w-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs py-2 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1 cursor-pointer"
      >
        <Plus size={14} />
        Log Real-Time Incident
      </button>
    </form>
  );
};
export default IncidentInputForm;
