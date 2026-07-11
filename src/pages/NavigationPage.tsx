import React, { useState } from "react";
import { StadiumState, Route, NavigationResult } from "../types/index.js";
import { stadiumApi } from "../services/api.js";
import { InteractiveMap } from "../components/InteractiveMap.js";
import { Navigation, Clock, Compass, HelpCircle, Footprints, RefreshCw, AlertTriangle, Accessibility } from "lucide-react";

interface NavigationPageProps {
  state: StadiumState;
}

export const NavigationPage: React.FC<NavigationPageProps> = ({ state }) => {
  const [source, setSource] = useState<string>("North Metro Station");
  const [destination, setDestination] = useState<string>("Main Concourse (North)");
  const [loading, setLoading] = useState<boolean>(false);
  const [routeResult, setRouteResult] = useState<NavigationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Group unique source nodes
  const sources = Array.from(new Set(state.routes.map((r) => r.source)));
  const destinations = Array.from(new Set(state.routes.map((r) => r.destination)));

  const handleRouteSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await stadiumApi.findRoute(source, destination);
      setRouteResult(res);
    } catch (err: any) {
      setError(err.message || "Failed to compute navigation paths.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6" id="navigation-page-container">
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Navigation className="text-blue-600 animate-pulse" />
          Smart Navigation and Accessibility Route Planner
        </h2>
        <p className="text-slate-500 text-xs">Challenge requirement: Smart Navigation and Accessibility. AI explains the safest supporter route around congestion, incidents, and mobility constraints.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Input Selection Form */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-1.5">
              <Compass size={16} className="text-blue-600" />
              Configure Supporter Journey
            </h3>
            
            <form onSubmit={handleRouteSearch} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Supporter Starting Point</label>
                <select
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setRouteResult(null);
                  }}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2.5 bg-white font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                >
                  {sources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Accessible Destination Concourse</label>
                <select
                  value={destination}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    setRouteResult(null);
                  }}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2.5 bg-white font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                >
                  {destinations.map((dest) => (
                    <option key={dest} value={dest}>
                      {dest}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                id="btn-navigate-calculate"
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    Calculating Paths...
                  </>
                ) : (
                  <>
                    <Navigation size={14} />
                    Evaluate Smart Navigation Route
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Quick Route Highlights */}
          {routeResult && (
            <div className="bg-slate-900 text-white rounded-xl p-5 shadow-sm space-y-4">
              <h4 className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider">Smart Navigation Business Value</h4>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-800 p-3.5 rounded-lg border border-slate-800 flex items-center gap-2.5">
                  <Clock size={18} className="text-emerald-400" />
                  <div>
                    <span className="text-[9px] text-slate-400 block font-mono">EST. TRAVEL TIME</span>
                    <span className="text-sm font-black text-emerald-300">
                      ~{routeResult.etaMinutes} mins
                    </span>
                  </div>
                </div>

                <div className="bg-slate-800 p-3.5 rounded-lg border border-slate-800 flex items-center gap-2.5">
                  <Footprints size={18} className="text-blue-400" />
                  <div>
                    <span className="text-[9px] text-slate-400 block font-mono">WALK DISTANCE</span>
                    <span className="text-sm font-black text-blue-300">
                      {routeResult.recommendedRoute.baseDistanceMeters}m
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <span className="font-bold text-slate-400 block text-[10px] uppercase">Recommended Supporter Path:</span>
                <div className="flex flex-wrap items-center gap-1.5 font-sans">
                  {routeResult.recommendedRoute.path.map((node, i) => (
                    <React.Fragment key={node}>
                      <span className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-lg font-semibold font-mono text-[10px]">
                        {node}
                      </span>
                      {i < routeResult.recommendedRoute.path.length - 1 && (
                        <span className="text-slate-500 font-bold">{`->`}</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: AI Justification & SVG Route Overlay */}
        <div className="lg:col-span-7 space-y-6">
          {routeResult ? (
            <div className="space-y-6">
              {/* Animated Map with Route overlay */}
              <InteractiveMap
                gates={state.gates}
                incidents={state.incidents}
                activeRoute={routeResult.recommendedRoute}
              />

              {/* Gemini AI Reason explanation */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Compass size={18} className="text-blue-600" />
                    AI Usage: Smart Route Justification
                  </h3>
                  <p className="text-[10px] text-slate-500">Formulated by Google Gemini 3.5 from route scores, live gate queues, incidents, and accessibility needs</p>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Why this route satisfies Smart Navigation:</span>
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4 italic">
                    "{routeResult.explanation}"
                  </p>
                </div>

                {/* Accessibility Support widget */}
                <div className="flex gap-3 bg-emerald-50/50 border border-emerald-100 p-3.5 rounded-lg text-xs text-emerald-800">
                  <Accessibility size={20} className="shrink-0 text-emerald-600 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-emerald-900 mb-0.5">Accessibility Requirement: Assistance Note</h4>
                    <p className="leading-relaxed opacity-90 text-[11px]">{routeResult.accessibilityNote}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm min-h-[400px] flex flex-col justify-center items-center text-center py-20 text-slate-400">
              <Navigation size={48} className="stroke-[1] mb-3 text-slate-300" />
              <h4 className="text-sm font-bold text-slate-700 font-sans">No Smart Navigation Route Calculated</h4>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                Select a supporter starting point and destination, then click "Evaluate Smart Navigation Route" to show Smart Navigation and Accessibility in action.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default NavigationPage;




