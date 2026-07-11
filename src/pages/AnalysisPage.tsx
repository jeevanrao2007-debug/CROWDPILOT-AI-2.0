import React, { useState, useEffect } from "react";
import { StadiumState, GateAnalysis, GateStatus } from "../types/index.js";
import { stadiumApi } from "../services/api.js";
import { Brain, CheckCircle, Users, Clock, AlertTriangle, RefreshCw } from "lucide-react";

interface AnalysisPageProps {
  state: StadiumState;
  preselectedGateId?: string;
}

export const AnalysisPage: React.FC<AnalysisPageProps> = ({ state, preselectedGateId }) => {
  const { gates } = state;
  const [selectedGateId, setSelectedGateId] = useState<string>(preselectedGateId || gates[0]?.id || "Gate A");
  const [loading, setLoading] = useState<boolean>(false);
  const [analysis, setAnalysis] = useState<GateAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync state if preselected gate changes from parent (e.g. clicking map)
  useEffect(() => {
    if (preselectedGateId) {
      setSelectedGateId(preselectedGateId);
      triggerAnalysis(preselectedGateId);
    }
  }, [preselectedGateId]);

  const triggerAnalysis = async (gateId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await stadiumApi.analyzeGate(gateId);
      setAnalysis(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to conduct AI analysis.");
    } finally {
      setLoading(false);
    }
  };

  const getRiskBadgeColor = (risk: string) => {
    switch (risk) {
      case "CRITICAL":
        return "bg-rose-100 text-rose-800 border-rose-200 ring-rose-500 animate-pulse";
      case "HIGH":
        return "bg-amber-100 text-amber-800 border-amber-200 ring-amber-500";
      case "MEDIUM":
        return "bg-yellow-100 text-yellow-800 border-yellow-200 ring-yellow-400";
      default:
        return "bg-emerald-100 text-emerald-800 border-emerald-200 ring-emerald-500";
    }
  };

  const selectedGateObj = gates.find((g) => g.id === selectedGateId) || gates[0];
  const density = selectedGateObj ? Math.round((selectedGateObj.currentCrowd / selectedGateObj.capacity) * 100) : 0;

  return (
    <div className="space-y-6" id="analysis-page-container">
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Brain className="text-blue-600" />
          AI Crowd Congestion Analysis
        </h2>
        <p className="text-slate-500 text-xs">
          Security staff run AI-powered congestion audits on gates to interpret complex telemetry risks and recommend immediate staff redirections, while the backend handles deterministic congestion calculations.
        </p>
      </div>
 
      {/* Main Grid: Gate Selector & Stats (Left) + Gemini Analysis Output (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Gate Selector & Telemetry Summary */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800">Select Gate for Crowd Risk Audit</h3>
            
            <div className="grid grid-cols-3 gap-2">
              {gates.map((g) => {
                const isSelected = selectedGateId === g.id;
                const gateDensity = Math.round((g.currentCrowd / g.capacity) * 100);
                return (
                  <button
                    key={g.id}
                    onClick={() => {
                      setSelectedGateId(g.id);
                      setAnalysis(null);
                    }}
                    className={`p-3 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      isSelected
                        ? "bg-blue-600 text-white border-blue-700 shadow-sm"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-xs font-bold">{g.id.replace("Gate ", "Gate ")}</span>
                    <span className="text-[10px] font-mono opacity-80 mt-1">{gateDensity}% Cap</span>
                  </button>
                );
              })}
            </div>
 
            {selectedGateObj && (
              <div className="border-t border-slate-100 pt-4 space-y-4">
                {/* Gate Telemetry Overview */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-500 flex items-center gap-1">
                      <Users size={14} className="text-slate-400" /> Capacity Load
                    </span>
                    <span className="font-bold text-slate-800">
                      {selectedGateObj.currentCrowd.toLocaleString()} / {selectedGateObj.capacity.toLocaleString()}
                    </span>
                  </div>
 
                  {/* Custom Progress Bar */}
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        density >= 90 ? "bg-rose-500" : density >= 75 ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                      style={{ width: `${density}%` }}
                    ></div>
                  </div>
 
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Queue Wait Time</span>
                      <span className="text-sm font-black text-slate-800 flex items-center gap-1 mt-0.5 font-mono">
                        <Clock size={14} className="text-amber-500" />
                        {selectedGateObj.queueTimeMinutes} min
                      </span>
                    </div>
 
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Gate Status</span>
                      <span className="text-sm font-black text-slate-800 flex items-center gap-1 mt-0.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            selectedGateObj.status === GateStatus.OPEN
                              ? "bg-emerald-500 animate-pulse"
                              : selectedGateObj.status === GateStatus.RESTRICTED
                              ? "bg-amber-500"
                              : "bg-rose-500"
                          }`}
                        ></span>
                        {selectedGateObj.status}
                      </span>
                    </div>
                  </div>
                </div>
 
                {/* Local incidents list on this gate */}
                <div>
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Active Incidents at This Gate</h4>
                  {state.incidents.filter((i) => i.gateId === selectedGateId && i.status === "ACTIVE").length === 0 ? (
                    <div className="p-3 bg-emerald-50/50 border border-emerald-100 rounded-lg text-[11px] text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle size={14} className="text-emerald-600" /> No active incidents. Crowd Management status is nominal.
                    </div>
                  ) : (
                    state.incidents
                      .filter((i) => i.gateId === selectedGateId && i.status === "ACTIVE")
                      .map((inc) => (
                        <div key={inc.id} className="p-3 bg-rose-50 border border-rose-100 rounded-lg space-y-1">
                          <div className="flex justify-between items-center text-[10px]">
                            <span className="font-bold text-rose-900">{inc.type}</span>
                            <span className="font-mono text-rose-500 uppercase font-black">{inc.severity}</span>
                          </div>
                          <p className="text-[10px] text-rose-800 leading-relaxed">{inc.description}</p>
                        </div>
                      ))
                  )}
                </div>
 
                {/* Analyze Trigger Button */}
                <button
                  onClick={() => triggerAnalysis(selectedGateId)}
                  disabled={loading}
                  id="btn-gate-ai-analyze"
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      Analyzing Crowd Telemetry…
                    </>
                  ) : (
                    <>
                      <Brain size={14} />
                      Run Crowd Risk AI Audit
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
 
        {/* Right Column: AI Analysis Report Result */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm min-h-[350px] flex flex-col justify-between">
            {loading ? (
              <div className="flex-1 flex flex-col justify-center items-center text-center space-y-4 py-16">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <div>
                <h4 className="text-sm font-bold text-slate-800">Gemini Analyzing Gate Telemetry…</h4>
                <p className="text-xs text-slate-500 max-w-sm mt-1">
                  Gemini 2.5 Flash is computing crowd density, queue bottleneck pressure, and generating actionable staff deployment recommendations.
                </p>
              </div>
              </div>
            ) : error ? (
              <div className="flex-1 flex flex-col justify-center items-center text-center space-y-3 py-16">
                <AlertTriangle size={32} className="text-rose-500 animate-bounce" />
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Operational Failure</h4>
                  <p className="text-xs text-slate-500 max-w-sm mt-1">{error}</p>
                </div>
              </div>
            ) : analysis ? (
              <div className="space-y-5 flex-1">
                {/* Result Header */}
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <Brain size={16} className="text-blue-600" />
                      Crowd Management — AI Congestion Risk Audit
                    </h3>
                    <p className="text-[10px] text-slate-500">Gate ID: {analysis.gate.id}</p>
                  </div>
                  <span
                    className={`px-3 py-1 text-xs font-black rounded-full border shadow-sm uppercase ${getRiskBadgeColor(
                      analysis.congestionRisk.riskLevel
                    )}`}
                  >
                    {analysis.congestionRisk.riskLevel} Risk
                  </span>
                </div>
 
                {/* Analytical Reasoning Paragraph */}
                <div className="space-y-1.5">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Gemini AI — Telemetry Reasoning</h4>
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4 italic">
                    "{analysis.congestionRisk.reasoning}"
                  </p>
                </div>
 
                {/* Tactical Actions List */}
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Operational Benefit — Staff Actions</h4>
                  <div className="grid grid-cols-1 gap-2.5">
                    {analysis.congestionRisk.recommendations.map((rec, index) => (
                      <div key={index} className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-100 bg-white shadow-sm hover:shadow transition-all">
                        <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <p className="text-xs text-slate-700 font-medium leading-normal">{rec}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-center items-center text-center py-20 text-slate-400">
                <Brain size={48} className="stroke-[1] mb-3 text-slate-300" />
                <h4 className="text-sm font-bold text-slate-700">Select a Gate to Run a Crowd Risk Audit</h4>
                <p className="text-xs text-slate-500 max-w-sm mt-1">
                  Choose an access gate from the perimeter index and click <strong>"Run Crowd Risk AI Audit"</strong> to invoke Gemini 2.5 Flash for a live crowd congestion analysis.
                </p>
              </div>
            )}
 
            {/* Footer */}
            <div className="border-t border-slate-100 pt-3 text-[10px] text-slate-400 text-right font-mono">
              Powered by Google Gemini 2.5 Flash — Challenge 4: Crowd Management & Operational Intelligence
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default AnalysisPage;

