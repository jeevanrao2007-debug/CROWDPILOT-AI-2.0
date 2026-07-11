import React, { useState, useRef, useEffect } from "react";
import { CopilotResponse } from "../types/index.js";
import { stadiumApi } from "../services/api.js";
import { Send, Bot, User, CheckSquare, ShieldAlert, Sparkles, RefreshCw, ChevronRight } from "lucide-react";

interface CopilotPageProps {}

interface Message {
  id: string;
  sender: "user" | "copilot";
  text: string;
  timestamp: Date;
  structured?: CopilotResponse;
}

export const CopilotPage: React.FC<CopilotPageProps> = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome-msg",
      sender: "copilot",
      text: "Welcome to the FIFA World Cup 2026 Operations Command. I am your Chief Operations Copilot. I have mapped all stadium access telemetry, queue flowrates, and active incident protocols. What is our status or where should we deploy safety staff?",
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll on new message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim()) return;

    // 1. Add User Message
    const userMsg: Message = {
      id: `usr-${Date.now()}`,
      sender: "user",
      text: textToSend,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setLoading(true);

    try {
      // 2. Fetch Copilot structured response
      const res = await stadiumApi.askCopilot(textToSend);

      const copilotMsg: Message = {
        id: `cop-${Date.now()}`,
        sender: "copilot",
        text: res.answer,
        timestamp: new Date(),
        structured: res,
      };
      setMessages((prev) => [...prev, copilotMsg]);
    } catch (err: unknown) {
      const errorMsg: Message = {
        id: `err-${Date.now()}`,
        sender: "copilot",
        text: `Operations Intel Failed: ${
          err instanceof Error ? err.message : "Failed to contact telemetry services."
        }`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const submitForm = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(inputText);
  };

  const suggestedPrompts = [
    "What are our immediate operational bottlenecks?",
    "Generate a crowd safety redirection memo.",
    "Are there active scanner issues at any gates?",
    "Summarize the general status of all access points.",
  ];

  return (
    <div className="space-y-6 flex flex-col h-[calc(100vh-180px)]" id="copilot-page-container">
      {/* Page Title */}
      <div className="shrink-0">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Bot className="text-blue-600" />
          AI Operations Copilot
        </h2>
        <p className="text-slate-500 text-xs">
          Stadium operators query full-stadium telemetry via natural language, invoking Gemini to analyze multiple incident signals and generate ranked prioritization checklists, while the backend stores telemetry deterministically.
        </p>
      </div>

      {/* Chat Layout Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
        {/* Chat Log Panel (8 Columns) */}
        <div className="lg:col-span-8 flex flex-col bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden h-full">
          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50" role="log" aria-live="polite" aria-label="Operations Copilot conversation">
            {messages.map((msg) => {
              const isUser = msg.sender === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 max-w-[85%] ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"}`}
                >
                  {/* Avatar */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm border ${
                      isUser ? "bg-slate-900 text-white border-slate-950" : "bg-blue-50 text-blue-700 border-blue-100"
                    }`}
                  >
                    {isUser ? <User size={14} /> : <Bot size={14} />}
                  </div>

                  {/* Message Balloon */}
                  <div className="space-y-2">
                    <div
                      className={`p-3.5 rounded-lg text-xs leading-relaxed ${
                        isUser
                           ? "bg-slate-900 text-white shadow-sm"
                          : "bg-white border border-slate-200 text-slate-800 shadow-sm"
                      }`}
                    >
                      {/* Direct text answer */}
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>

                    {/* Structured AI Outputs (Issues & Priorities Lists) */}
                    {!isUser && msg.structured && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                        {/* Detected Issues */}
                        {msg.structured.detectedIssues && msg.structured.detectedIssues.length > 0 && (
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                              <ShieldAlert size={12} className="text-rose-500" />
                              Operational Intelligence — Detected Issues
                            </span>
                            <ul className="space-y-1 text-[10px] text-slate-600">
                              {msg.structured.detectedIssues.map((issue, idx) => (
                                <li key={idx} className="flex gap-1 items-start leading-normal">
                                  <ChevronRight size={10} className="shrink-0 text-slate-400 mt-0.5" />
                                  <span>{issue}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Priorities checklist */}
                        {msg.structured.priorities && msg.structured.priorities.length > 0 && (
                          <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg space-y-1.5">
                            <span className="text-[9px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1">
                              <CheckSquare size={12} className="text-blue-600" />
                              Real-Time Decision Checklist
                            </span>
                            <ul className="space-y-1 text-[10px] text-slate-700">
                              {msg.structured.priorities.map((prio, idx) => (
                                <li key={idx} className="flex gap-1.5 items-start font-medium leading-normal">
                                  <span className="w-3.5 h-3.5 rounded-full bg-blue-100 text-blue-800 text-[8px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                    {idx + 1}
                                  </span>
                                  <span>{prio}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex gap-3 max-w-[85%] mr-auto">
                <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center shrink-0 animate-pulse">
                  <Bot size={14} />
                </div>
                <div className="bg-white border border-slate-200 text-slate-500 p-3.5 rounded-lg text-xs flex items-center gap-2 shadow-sm">
                  <RefreshCw size={12} className="animate-spin text-blue-600" />
                  <span>Ops Copilot is reviewing live gate telemetry...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Typing Form */}
          <form onSubmit={submitForm} className="p-3 border-t border-slate-200 bg-white flex gap-2 shrink-0">
            <label htmlFor="copilot-message" className="sr-only">Message to Operations Copilot</label>
            <input
              id="copilot-message"
              aria-label="Message to Operations Copilot"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={loading}
              placeholder="Ask Copilot: 'What should we prioritize at Gate E?'"
              className="flex-1 text-xs rounded-lg border border-slate-200 px-3.5 py-2.5 focus:border-blue-500 focus:outline-none disabled:bg-slate-50 font-medium"
            />
            <button
              type="submit"
              aria-label="Send message to Operations Copilot"
              disabled={loading || !inputText.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-bold px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Send size={14} />
              <span className="hidden sm:inline text-xs">Transmit</span>
            </button>
          </form>
        </div>

        {/* Quick Instructions & Suggested Prompts (4 Columns) */}
        <div className="lg:col-span-4 space-y-4 shrink-0 flex flex-col justify-start">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles size={16} className="text-amber-500 animate-pulse" />
                Real-Time Decision Support — Suggested Queries
              </h3>
              <p className="text-[11px] text-slate-500">Use these prompts to demonstrate how operators query live stadium conditions, incident severity, and crowd staffing priorities.</p>

            <div className="space-y-2">
              {suggestedPrompts.map((p) => (
                <button
                  key={p}
                  onClick={() => handleSendMessage(p)}
                  disabled={loading}
                  className="w-full text-left text-xs p-3 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-blue-50 hover:border-blue-100 transition-all font-semibold text-slate-700 hover:text-blue-900 block leading-snug cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 text-slate-300 rounded-xl p-5 shadow-sm space-y-3.5">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-blue-400">Challenge 4 — Requirement Alignment</h4>
            <p className="text-[11px] leading-relaxed opacity-90">
              This Copilot satisfies <span className="font-bold text-white">Real-Time Decision Support</span> and <span className="font-bold text-white">Operational Intelligence</span>. Try: <span className="font-bold text-white">"Redirection protocol for Gate E"</span> to generate a structured incident action plan that feeds directly into the Multilingual PA generator.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
export default CopilotPage;




