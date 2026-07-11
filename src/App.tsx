import { useState, useEffect, useCallback } from "react";
import { stadiumApi } from "./services/api.js";
import { StadiumState, GateStatus, IncidentSeverity, Announcement } from "./types/index.js";
import { DashboardPage } from "./pages/DashboardPage.js";
import { AnalysisPage } from "./pages/AnalysisPage.js";
import { NavigationPage } from "./pages/NavigationPage.js";
import { CopilotPage } from "./pages/CopilotPage.js";
import { AnnouncementsPage } from "./pages/AnnouncementsPage.js";
import { LayoutDashboard, Brain, Navigation, Bot, Languages, RefreshCw, ShieldAlert } from "lucide-react";

export default function App() {
  const [stadiumState, setStadiumState] = useState<StadiumState | null>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [analysisPreselectedGateId, setAnalysisPreselectedGateId] = useState<string>("Gate A");
  const [syncLoading, setSyncLoading] = useState<boolean>(false);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<{ passed: number; failed: number } | null>(null);
  const [runningDiagnostics, setRunningDiagnostics] = useState<boolean>(false);

  const handleRunDiagnostics = async () => {
    setRunningDiagnostics(true);
    try {
      const res = await fetch("/api/stadium/run-tests", { method: "POST" });
      const parsed = await res.json();
      setTestResults(parsed.data);
    } catch (err) {
      console.error("Diagnostics failed:", err);
    } finally {
      setRunningDiagnostics(false);
    }
  };


  // 1. Fetch entire stadium state from full-stack Express API
  const refreshStadiumState = useCallback(async (showLoading = false) => {
    if (showLoading) setSyncLoading(true);
    try {
      const state = await stadiumApi.getStadiumState();
      setStadiumState(state);

      // Check if any critical/high incidents exist to warn organizer
      const activeHigh = state.incidents.filter(
        (i) => i.status === "ACTIVE" && (i.severity === IncidentSeverity.CRITICAL || i.severity === IncidentSeverity.HIGH)
      );
      if (activeHigh.length > 0) {
        setAlertMessage(`CRITICAL ALERT: ${activeHigh[0].type} at ${activeHigh[0].gateId}. REDIRECT protocols suggested.`);
      } else {
        setAlertMessage(null);
      }
    } catch (err: any) {
      console.error("Failed to sync live stadium state:", err);
    } finally {
      if (showLoading) setSyncLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStadiumState(true);

    // Dynamic background polling loop to simulate active telemetry feeds every 10 seconds
    const interval = setInterval(() => {
      refreshStadiumState(false);
    }, 10000);

    return () => clearInterval(interval);
  }, [refreshStadiumState]);

  // 2. Telemetry actions
  const handleUpdateGate = async (gateId: string, currentCrowd: number, queueTime: number, status: GateStatus) => {
    try {
      await stadiumApi.updateGateTelemetry(gateId, currentCrowd, queueTime, status);
      await refreshStadiumState(false);
    } catch (err) {
      console.error("Failed to update gate:", err);
    }
  };

  const handleReportIncident = async (gateId: string, type: string, severity: IncidentSeverity, description: string) => {
    try {
      await stadiumApi.reportIncident(gateId, type, severity, description);
      await refreshStadiumState(false);
    } catch (err) {
      console.error("Failed to report incident:", err);
    }
  };

  const handleResolveIncident = async (incidentId: string) => {
    try {
      await stadiumApi.resolveIncident(incidentId);
      await refreshStadiumState(false);
    } catch (err) {
      console.error("Failed to resolve incident:", err);
    }
  };

  const handleReset = async () => {
    try {
      await stadiumApi.resetState();
      await refreshStadiumState(true);
    } catch (err) {
      console.error("Failed to reset database state:", err);
    }
  };

  const handleSelectGateForAnalysis = (gateId: string) => {
    setAnalysisPreselectedGateId(gateId);
    setActiveTab("analysis");
  };

  const handleNewAnnouncement = (ann: Announcement) => {
    // Force sync to retrieve latest announcement list
    refreshStadiumState(false);
  };

  if (!stadiumState) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center text-center space-y-4">
        <div className="w-12 h-12 border-4 border-sky-600 border-t-transparent rounded-full animate-spin"></div>
        <div>
          <h2 className="text-sm font-bold text-slate-800">CrowdPilot AI Operations Center</h2>
          <p className="text-xs text-slate-500 mt-1">Booting stadium operations database and connecting Gemini API models...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* Skip to main content - accessibility for keyboard and screen reader users */}
      <a href="#main-content" className="skip-to-main">Skip to main content</a>

      {/* Critical active warning notification bar */}
      {alertMessage && (
        <div role="alert" aria-live="assertive" className="bg-red-50 border-b border-red-200 text-red-800 px-6 py-2.5 text-xs font-semibold flex items-center gap-2 animate-pulse justify-center">
          <ShieldAlert size={14} className="text-red-600" />
          <span>{alertMessage}</span>
        </div>
      )}

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col md:flex-row h-screen overflow-hidden">
        {/* Left Navigation Rails Panel (Desktop) */}
        <aside className="w-full md:w-64 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0">
          <div>
            {/* Sidebar Branding Header */}
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-md">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
                  </svg>
                </div>
                <div>
                  <h1 className="font-bold text-base leading-none text-slate-900">CrowdPilot</h1>
                  <p className="text-[10px] text-blue-600 font-bold uppercase tracking-widest mt-1">FIFA 2026 Smart Stadium</p>
                </div>
              </div>
            </div>

            <nav className="p-4 space-y-1">
              {/* Tab 1: Stadium Ops */}
              <button
                onClick={() => setActiveTab("dashboard")}
                className={`w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "dashboard"
                    ? "bg-blue-50 text-blue-700 font-bold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <LayoutDashboard size={18} />
                Stadium Ops
              </button>

              {/* Tab 2: Crowd Analyzer */}
              <button
                onClick={() => setActiveTab("analysis")}
                className={`w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "analysis"
                    ? "bg-blue-50 text-blue-700 font-bold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Brain size={18} />
                Crowd Risk
              </button>

              {/* Tab 3: Route Planner */}
              <button
                onClick={() => setActiveTab("navigation")}
                className={`w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "navigation"
                    ? "bg-blue-50 text-blue-700 font-bold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Navigation size={18} />
                Smart Navigation
              </button>

              {/* Tab 4: Copilot Dialogue */}
              <button
                onClick={() => setActiveTab("copilot")}
                className={`w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "copilot"
                    ? "bg-blue-50 text-blue-700 font-bold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Bot size={18} />
                Decision Copilot
              </button>

              {/* Tab 5: PA Translations */}
              <button
                onClick={() => setActiveTab("announcements")}
                className={`w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "announcements"
                    ? "bg-blue-50 text-blue-700 font-bold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Languages size={18} />
                Multilingual PA
              </button>
            </nav>
          </div>

          {/* Infrastructure footer metadata card */}
          <div className="p-4 border-t border-slate-100">
            <div className="bg-slate-50 rounded-lg p-3.5 text-xs text-slate-500 border border-slate-200 space-y-2.5">
              <span className="block font-bold text-[10px] text-slate-700 tracking-wider uppercase">Operational Intelligence</span>
              <div className="flex items-center gap-2 text-[11px]">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="font-semibold text-slate-700">Gemini 2.5 Active</span>
              </div>

              <div className="border-t border-slate-200/60 pt-2 space-y-1.5">
                <button
                  onClick={handleRunDiagnostics}
                  disabled={runningDiagnostics}
                  id="btn-sidebar-diagnostics"
                  className="w-full text-center py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:bg-slate-200 text-white font-semibold text-[9px] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  {runningDiagnostics ? (
                    <>
                      <RefreshCw size={10} className="animate-spin" /> Testing...
                    </>
                  ) : (
                    "Run Logic Diagnostics"
                  )}
                </button>

                {testResults && (
                  <div className="p-2 bg-emerald-50 border border-emerald-100 rounded-lg text-emerald-800 flex flex-col gap-0.5">
                    <div className="flex justify-between font-bold text-[9px]">
                      <span>Passed: {testResults.passed}</span>
                      <span>Failed: {testResults.failed}</span>
                    </div>
                    <span className="text-[8px] opacity-90 leading-tight">Route, risk, and API logic audits matched.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </aside>

        {/* Right workspace frame: header + content */}
        <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
          {/* Top Header Panel */}
          <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="text-slate-400">Smart Stadium:</span>
              <span className="text-slate-950">Lusail Iconic Stadium</span>
              <div className="h-4 w-[1px] bg-slate-200"></div>
              <span className="text-slate-400">Match:</span>
              <span className="text-slate-950 italic">USA vs England (Final)</span>
            </div>

            <div className="flex items-center gap-4">
              {stadiumState.incidents.filter(i => i.status === "ACTIVE").length > 0 && (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-600 rounded-full border border-red-100 text-[10px] font-bold uppercase tracking-tight">
                  <ShieldAlert size={12} />
                  <span>{stadiumState.incidents.filter(i => i.status === "ACTIVE").length} Active Alerts</span>
                </div>
              )}
              
              {syncLoading ? (
                <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200">
                  <RefreshCw size={11} className="animate-spin" /> Syncing...
                </span>
              ) : (
                <button
                  onClick={() => refreshStadiumState(true)}
                  className="text-[10px] font-mono text-slate-500 hover:text-slate-800 flex items-center gap-1 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 transition-colors"
                  title="Manual Telemetry Sync"
                >
                  <RefreshCw size={11} /> Sync Telemetry
                </button>
              )}

              <div className="w-8 h-8 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-700 font-bold text-xs" title="jeevanrao2007@gmail.com">
                JR
              </div>
            </div>
          </header>

          {/* Dynamic Workspace Content Canvas */}
          <main id="main-content" className="flex-1 p-8 overflow-y-auto w-full min-h-0 bg-[#F8FAFC]" aria-label="CrowdPilot AI main workspace">
            {activeTab === "dashboard" && (
              <DashboardPage
                state={stadiumState}
                onUpdateGate={handleUpdateGate}
                onReportIncident={handleReportIncident}
                onResolveIncident={handleResolveIncident}
                onReset={handleReset}
                onNavigateToTab={setActiveTab}
                onSelectGateForAnalysis={handleSelectGateForAnalysis}
              />
            )}

            {activeTab === "analysis" && (
              <AnalysisPage state={stadiumState} preselectedGateId={analysisPreselectedGateId} />
            )}

            {activeTab === "navigation" && <NavigationPage state={stadiumState} />}

            {activeTab === "copilot" && <CopilotPage state={stadiumState} />}

            {activeTab === "announcements" && (
              <AnnouncementsPage state={stadiumState} onNewAnnouncement={handleNewAnnouncement} />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}


