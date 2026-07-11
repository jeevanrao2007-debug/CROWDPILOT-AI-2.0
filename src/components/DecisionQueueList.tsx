import React from "react";
import { Incident, IncidentSeverity } from "../types/index.js";
import { CheckCircle, ShieldAlert } from "lucide-react";

interface DecisionQueueListProps {
  incidents: Incident[];
  onResolveIncident: (incidentId: string) => void;
}

export const DecisionQueueList: React.FC<DecisionQueueListProps> = ({ incidents, onResolveIncident }) => {
  const activeIncidents = incidents.filter((i) => i.status === "ACTIVE");

  return (
    <div className="space-y-3">
      {activeIncidents.length === 0 ? (
        <div className="text-center py-6 text-slate-400 text-xs flex flex-col items-center gap-2">
          <CheckCircle size={24} className="text-emerald-500" />
          No active incidents. Real-Time Decision Support queue is clear.
        </div>
      ) : (
        activeIncidents.map((inc) => (
          <div
            key={inc.id}
            className="p-3 border border-slate-100 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors"
          >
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
                className="text-[9px] bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-2 py-1 rounded font-semibold transition-colors cursor-pointer"
              >
                Resolve Decision Item
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
};
export default DecisionQueueList;
