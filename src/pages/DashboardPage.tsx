import React from "react";
import { StadiumState, GateStatus, IncidentSeverity } from "../types/index.js";
import { InteractiveMap } from "../components/InteractiveMap.js";
import { TelemetrySimulator } from "../components/TelemetrySimulator.js";
import { Users, AlertCircle, Volume2, ShieldAlert, Zap, Clock, Navigation, Bot, Languages } from "lucide-react";

interface DashboardPageProps {
  state: StadiumState;
  onUpdateGate: (gateId: string, currentCrowd: number, queueTime: number, status: GateStatus) => void;
  onReportIncident: (gateId: string, type: string, severity: IncidentSeverity, description: string) => void;
  onResolveIncident: (incidentId: string) => void;
  onReset: () => void;
  onNavigateToTab: (tab: string) => void;
  onSelectGateForAnalysis: (gateId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  state,
  onUpdateGate,
  onReportIncident,
  onResolveIncident,
  onReset,
  onNavigateToTab,
  onSelectGateForAnalysis,
}) => {
  const { gates, incidents, announcements } = state;

  // Calculate high-level KPI aggregations
  const totalCrowd = gates.reduce((acc, g) => acc + g.currentCrowd, 0);
  const totalCapacity = gates.reduce((acc, g) => acc + g.capacity, 0);
  const crowdPercentage = Math.round((totalCrowd / totalCapacity) * 100);

  const activeIncidents = incidents.filter((i) => i.status === "ACTIVE");
  const criticalIncidentsCount = activeIncidents.filter(
    (i) => i.severity === "HIGH" || i.severity === "CRITICAL"
  ).length;

  const congestedGatesCount = gates.filter(
    (g) => g.queueTimeMinutes >= 35 || g.status === GateStatus.RESTRICTED
  ).length;

  return (
    <div className="space-y-6" id="dashboard-page-container">
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Smart Stadium Operations Dashboard
        </h2>
        <p className="text-slate-500 text-xs">
          Command center operators monitor live stadium telemetry and deploy AI-prioritized task lists to resolve crowd bottlenecks and incident alerts dynamically.
        </p>
      </div>
      {/* KPI Highlight Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Card 1: Crowd Load */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3.5 bg-blue-50 text-blue-600 rounded-lg">
            <Users size={24} />
          </div>
          <div aria-label={`Supporter influx: ${totalCrowd.toLocaleString()} fans, ${crowdPercentage}% of capacity`}>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Stadium Ops — Supporter Influx</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{totalCrowd.toLocaleString()}</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              {crowdPercentage}% venue capacity
            </p>
          </div>
        </div>

        {/* Card 2: Queues */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3.5 bg-amber-50 text-amber-600 rounded-lg">
            <Clock size={24} />
          </div>
          <div aria-label={`Crowd Management queue status: ${congestedGatesCount > 0 ? `${congestedGatesCount} gates restricted` : 'Optimal flow rate'}`}>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Crowd Management — Queue Wait</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{congestedGatesCount > 0 ? "Elevated" : "Normal"}</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              {congestedGatesCount > 0 ? `${congestedGatesCount} gates congested` : "All gates free-flow"}
            </p>
          </div>
        </div>

        {/* Card 3: Active Incidents */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3.5 bg-rose-50 text-rose-600 rounded-lg">
            <ShieldAlert size={24} />
          </div>
          <div aria-label={`Active incidents: ${activeIncidents.length} total, ${criticalIncidentsCount} high priority`}>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Real-Time Decision Support — Alerts</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{activeIncidents.length}</h3>
            <p className="text-[11px] text-rose-600 font-semibold">
              {criticalIncidentsCount} High Priority
            </p>
          </div>
        </div>

        {/* Card 4: PA Announcements */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <Volume2 size={24} />
          </div>
          <div aria-label={`Multilingual PA announcements: ${announcements.length} generated`}>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Multilingual Assistance — PA Broadcasts</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{announcements.length}</h3>
            <p className="text-[11px] text-slate-500 font-medium">EN / ES / FR / PT active</p>
          </div>
        </div>
      </div>

      {/* Main Grid: Interactive Map + Telemetry Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Map Visualizer (7 Columns) */}
        <div className="lg:col-span-7">
          <InteractiveMap
            gates={gates}
            incidents={state.incidents}
            onGateSelect={onSelectGateForAnalysis}
          />
        </div>

        {/* Telemetry Control Center (5 Columns) */}
        <div className="lg:col-span-5">
          <TelemetrySimulator
            gates={gates}
            incidents={state.incidents}
            onUpdateGate={onUpdateGate}
            onReportIncident={onReportIncident}
            onResolveIncident={onResolveIncident}
            onReset={onReset}
          />
        </div>
      </div>

      {/* Alert Banner / Actionable Feed Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Recent Broadcasts Feed */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col h-[280px]">
          <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-1.5 border-b border-slate-100 pb-2">
            <Volume2 size={16} className="text-emerald-500" />
            Multilingual Assistance — Live PA Broadcast Log
          </h3>
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1" role="feed" aria-label="Recent multilingual PA broadcasts">
            {announcements.length === 0 ? (
              <p className="text-slate-400 text-xs text-center py-10">No multilingual PA broadcasts yet. Use the <strong>Multilingual PA</strong> tab to generate EN / ES / FR / PT safety copy.</p>
            ) : (
              announcements.map((ann) => (
                <div key={ann.id} className="text-xs border-l-2 border-emerald-500 pl-3 py-2 bg-emerald-50/20 rounded-r-lg p-2.5">
                  <div className="flex justify-between items-center mb-1 text-[10px] font-mono text-slate-400">
                    <span className="font-bold text-slate-700">{ann.situation}</span>
                    <span>{new Date(ann.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed italic">"{ann.english}"</p>
                  <p className="text-[10px] text-slate-500 mt-1">ES: {ann.spanish.slice(0, 50)}...</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Operations Guide & Actions */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col h-[280px]">
          <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-1.5 border-b border-slate-100 pb-2">
            <Zap size={16} className="text-blue-600" />
            Challenge 4 — Feature Navigator
          </h3>
          <div className="flex-1 flex flex-col justify-between">
            <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => onNavigateToTab("analysis")}
                  aria-label="Navigate to Crowd Management: analyze gate congestion risk"
                  className="p-3 text-left border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 rounded-lg transition-all flex flex-col gap-1 text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="font-bold text-blue-950 flex items-center gap-1">
                    <AlertCircle size={14} className="text-blue-600" /> Crowd Risk AI
                  </span>
                  <span className="text-[10px] text-slate-500 leading-tight">Gemini audits gate density, queue wait, and incident pressure.</span>
                </button>

                <button
                  onClick={() => onNavigateToTab("navigation")}
                  aria-label="Navigate to Smart Navigation: safe supporter routing"
                  className="p-3 text-left border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 rounded-lg transition-all flex flex-col gap-1 text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="font-bold text-blue-950 flex items-center gap-1">
                    <Navigation size={14} className="text-blue-600" /> Smart Navigation
                  </span>
                  <span className="text-[10px] text-slate-500 leading-tight">Deterministic routing avoids congested gates. Gemini explains the path.</span>
                </button>

                <button
                  onClick={() => onNavigateToTab("copilot")}
                  aria-label="Navigate to Decision Copilot: real-time operational AI assistant"
                  className="p-3 text-left border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 rounded-lg transition-all flex flex-col gap-1 text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="font-bold text-blue-950 flex items-center gap-1">
                    <Bot size={14} className="text-blue-600" /> Ops Copilot
                  </span>
                  <span className="text-[10px] text-slate-500 leading-tight">Ask Gemini for ranked incident priorities and redirection protocols.</span>
                </button>

                <button
                  onClick={() => onNavigateToTab("announcements")}
                  aria-label="Navigate to Multilingual Assistance: generate four-language PA announcements"
                  className="p-3 text-left border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 rounded-lg transition-all flex flex-col gap-1 text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="font-bold text-blue-950 flex items-center gap-1">
                    <Languages size={14} className="text-blue-600" /> Multilingual PA
                  </span>
                  <span className="text-[10px] text-slate-500 leading-tight">Gemini generates EN / ES / FR / PT PA copy from plain English scenarios.</span>
                </button>
            </div>
            
            <div className="mt-4 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] text-slate-500 leading-relaxed">
              <span className="font-bold text-slate-700">Challenge 4 — Smart Stadiums & Tournament Operations:</span> This integrated dashboard serves as the central hub for real-time venue safety, AI-driven crowd analytics, and automated multi-language incident response.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default DashboardPage;

