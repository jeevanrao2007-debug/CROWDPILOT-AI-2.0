import React, { useState } from "react";
import { Announcement } from "../types/index.js";
import { stadiumApi } from "../services/api.js";
import { Languages, Copy, Check, Megaphone, RefreshCw, AlertTriangle } from "lucide-react";

interface AnnouncementsPageProps {
  onNewAnnouncement: (ann: Announcement) => void;
}

export const AnnouncementsPage: React.FC<AnnouncementsPageProps> = ({ onNewAnnouncement }) => {
  const [situation, setSituation] = useState<string>(
    "Southwest Gate E queues are high. Please proceed to West Gate F. Hosts are ready to assist you."
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<Announcement | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!situation.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await stadiumApi.generateAnnouncement(situation);
      setResult(res);
      // Trigger a state sync in the main app to update history
      onNewAnnouncement(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate multilingual announcements.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="space-y-6" id="announcements-page-container">
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Languages className="text-blue-600" />
          Multilingual Public Announcement Generator
        </h2>
        <p className="text-slate-500 text-xs">
          Broadcast coordinators input plain English scenarios to generate public-address announcements, leveraging Gemini to translate and synthesize calm, safety-tailored safety notices in English, Spanish, French, and Portuguese.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Generator Form Input (5 Columns) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Megaphone size={16} className="text-blue-600 animate-pulse" />
              Compose Operational Situation
            </h3>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Enter a stadium operations scenario in plain English. Gemini 2.5 Flash generates calm, concise public-address copy in English, Spanish, French, and Portuguese.
            </p>

            <form onSubmit={handleGenerate} className="space-y-4">
              <div>
                <label htmlFor="announcement-situation" className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                  Situational Memo
                </label>
                <textarea
                  id="announcement-situation"
                  aria-label="Broadcast situation"
                  value={situation}
                  onChange={(e) => setSituation(e.target.value)}
                  rows={4}
                  required
                  placeholder="e.g. Southwest Gate E ticket checkers are overloaded. Divert spectators to Gate F."
                  className="w-full text-xs rounded-lg border border-slate-200 p-3.5 focus:border-blue-500 focus:outline-none font-medium leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                id="btn-announcement-generate"
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    Generating Translations...
                  </>
                ) : (
                  <>
                    <Languages size={14} />
                    Generate Multilingual Assistance Copy
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Quick templates helper */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2.5">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Challenge-Aligned PA Scenario Templates</h4>
            <div className="space-y-2">
              <button
                onClick={() => setSituation("Gate A ticket scanner networks are back online. Fans can use all turnstiles.")}
                className="w-full text-left text-[10px] bg-white border border-slate-200 hover:border-blue-300 rounded-lg p-2.5 transition-all block text-slate-600 cursor-pointer font-medium"
              >
                "Gate A scanners back online..."
              </button>
              <button
                onClick={() => setSituation("Attention Supporter Groups: West Gate F security lines are optimal. Proceed there for immediate boarding.")}
                className="w-full text-left text-[10px] bg-white border border-slate-200 hover:border-blue-300 rounded-lg p-2.5 transition-all block text-slate-600 cursor-pointer font-medium"
              >
                "Gate F optimal flow rates..."
              </button>
              <button
                onClick={() => setSituation("Kickoff delayed by 15 minutes due to team bus transit bunching. Maintain orderly concourse flows.")}
                className="w-full text-left text-[10px] bg-white border border-slate-200 hover:border-blue-300 rounded-lg p-2.5 transition-all block text-slate-600 cursor-pointer font-medium"
              >
                "Kickoff delayed by 15 minutes..."
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Broadcast Copy Sheets (7 Columns) */}
        <div className="lg:col-span-7">
          {loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm min-h-[400px] flex flex-col justify-center items-center text-center space-y-4 py-20">
              <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              <div>
                <h4 className="text-sm font-bold text-slate-800">Generating Multilingual PA Copy…</h4>
                <p className="text-xs text-slate-500 max-w-sm mt-1">
                  Gemini 2.5 Flash is drafting concise safety announcements for international supporters in EN / ES / FR / PT.
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm min-h-[400px] flex flex-col justify-center items-center text-center space-y-3 py-20">
              <AlertTriangle size={32} className="text-rose-500 animate-bounce" />
              <h4 className="text-sm font-bold text-slate-800 font-sans">Translation Failed</h4>
              <p className="text-xs text-slate-500 max-w-sm mt-1">{error}</p>
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="bg-slate-900 text-white p-4.5 rounded-t-xl flex justify-between items-center shadow-sm">
                <div>
                  <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest font-mono">MULTILINGUAL ASSISTANCE — PA BROADCAST</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">Created at: {new Date(result.createdAt).toLocaleTimeString()}</p>
                </div>
                <Megaphone size={18} className="text-emerald-400 animate-bounce" />
              </div>

              {/* 4 Languages Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. English */}
                <div className="bg-white border border-slate-200 rounded-xl p-4.5 shadow-sm relative flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-2.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      ENGLISH (EN)
                    </span>
                    <button
                      onClick={() => copyToClipboard(result.english, "en")}
                      className="p-1.5 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      title="Copy English announcement"
                      aria-label="Copy English announcement"
                    >
                      {copiedField === "en" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed font-semibold italic">"{result.english}"</p>
                </div>

                {/* 2. Spanish */}
                <div className="bg-white border border-slate-200 rounded-xl p-4.5 shadow-sm relative flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-2.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      SPANISH / ESPANOL (ES)
                    </span>
                    <button
                      onClick={() => copyToClipboard(result.spanish, "es")}
                      className="p-1.5 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      title="Copy Spanish announcement"
                      aria-label="Copy Spanish announcement"
                    >
                      {copiedField === "es" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed font-semibold italic">"{result.spanish}"</p>
                </div>

                {/* 3. French */}
                <div className="bg-white border border-slate-200 rounded-xl p-4.5 shadow-sm relative flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-2.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      FRENCH / FRANCAIS (FR)
                    </span>
                    <button
                      onClick={() => copyToClipboard(result.french, "fr")}
                      className="p-1.5 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      title="Copy French announcement"
                      aria-label="Copy French announcement"
                    >
                      {copiedField === "fr" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed font-semibold italic">"{result.french}"</p>
                </div>

                {/* 4. Portuguese */}
                <div className="bg-white border border-slate-200 rounded-xl p-4.5 shadow-sm relative flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-2.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      PORTUGUESE / PORTUGUES (PT)
                    </span>
                    <button
                      onClick={() => copyToClipboard(result.portuguese, "pt")}
                      className="p-1.5 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      title="Copy Portuguese announcement"
                      aria-label="Copy Portuguese announcement"
                    >
                      {copiedField === "pt" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed font-semibold italic">"{result.portuguese}"</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm min-h-[400px] flex flex-col justify-center items-center text-center py-20 text-slate-400">
              <Languages size={48} className="stroke-[1] mb-3 text-slate-300" />
              <h4 className="text-sm font-bold text-slate-700 font-sans">No Multilingual PA Copy Yet</h4>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                Enter a stadium operations scenario and click <strong>"Generate Multilingual Assistance Copy"</strong> to demonstrate Challenge 4: Multilingual Assistance.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default AnnouncementsPage;






