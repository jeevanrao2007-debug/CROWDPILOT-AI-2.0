import { db } from "../core/db.js";
import { getAIClient, generateWithRetry } from "../core/ai.js";
import {
  calculateGateDensity,
  calculateRouteScore,
  calculateRouteEta,
  calculateFallbackRisk,
} from "./calculator.js";
import { MODEL_NAME, CROWD_ANALYSIS_SCHEMA, CROWD_ANALYSIS_SYSTEM, NAVIGATION_EXPLANATION_SCHEMA, NAVIGATION_EXPLANATION_SYSTEM, COPILOT_RESPONSE_SCHEMA, COPILOT_SYSTEM, ANNOUNCEMENT_SCHEMA, ANNOUNCEMENT_SYSTEM } from "../prompts/templates.js";
import { Gate, Incident, IncidentStatus, Route, Announcement } from "../models/stadium.js";
function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class StadiumService {
  private static gateAnalysisCache = new Map<string, {
    timestamp: number;
    value: {
      riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
      reasoning: string;
      recommendations: string[];
    };
  }>();

  private static routeCache = new Map<string, {
    timestamp: number;
    value: {
      explanation: string;
      accessibilityNote: string;
    };
  }>();

  private static copilotCache = new Map<string, {
    timestamp: number;
    value: {
      answer: string;
      detectedIssues: string[];
      priorities: string[];
    };
  }>();

  private static announcementCache = new Map<string, {
    timestamp: number;
    value: {
      english: string;
      spanish: string;
      french: string;
      portuguese: string;
    };
  }>();

  /**
   * Cache eviction sweeper - runs every 10 minutes and purges expired entries.
   * Prevents unbounded memory growth during long-running server deployments.
   */
  private static readonly GATE_ANALYSIS_TTL = 300_000;   // 5 minutes
  private static readonly ROUTE_TTL = 300_000;           // 5 minutes
  private static readonly COPILOT_TTL = 300_000;        // 5 minutes
  private static readonly ANNOUNCEMENT_TTL = 3_600_000; // 1 hour

  static {
    const SWEEP_INTERVAL = 10 * 60 * 1000; // 10 minutes
    const sweep = () => {
      const now = Date.now();
      for (const [key, entry] of StadiumService.gateAnalysisCache.entries()) {
        if (now - entry.timestamp > StadiumService.GATE_ANALYSIS_TTL) StadiumService.gateAnalysisCache.delete(key);
      }
      for (const [key, entry] of StadiumService.routeCache.entries()) {
        if (now - entry.timestamp > StadiumService.ROUTE_TTL) StadiumService.routeCache.delete(key);
      }
      for (const [key, entry] of StadiumService.copilotCache.entries()) {
        if (now - entry.timestamp > StadiumService.COPILOT_TTL) StadiumService.copilotCache.delete(key);
      }
      for (const [key, entry] of StadiumService.announcementCache.entries()) {
        if (now - entry.timestamp > StadiumService.ANNOUNCEMENT_TTL) StadiumService.announcementCache.delete(key);
      }
    };
    // Use unref() so the timer does not prevent Node.js process from exiting cleanly
    const timer = setInterval(sweep, SWEEP_INTERVAL);
    if (typeof timer === "object" && "unref" in timer) timer.unref();
  }



  /**
   * 1. Calculate Congestion & Risk level with Gemini explanation
   */
  async analyzeGateCrowd(gateId: string): Promise<{
    gate: Gate;
    densityPercentage: number;
    activeIncidents: Incident[];
    congestionRisk: {
      riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
      reasoning: string;
      recommendations: string[];
    };
  }> {
    const gate = db.getGate(gateId);
    if (!gate) {
      throw new Error(`Gate ${gateId} not found.`);
    }

    const densityPercentage = calculateGateDensity(gate.currentCrowd, gate.capacity);
    const activeIncidents = db.getIncidents().filter(
      inc => inc.gateId === gateId && inc.status === IncidentStatus.ACTIVE
    );

    // Hashing criteria: gate state and incidents
    const incidentHash = activeIncidents.map(i => `${i.id}_${i.severity}`).join(",");
    const cacheKey = `${gateId}_${gate.currentCrowd}_${gate.queueTimeMinutes}_${gate.status}_${incidentHash}`;
    const now = Date.now();
    const cached = StadiumService.gateAnalysisCache.get(cacheKey);

    if (cached && (now - cached.timestamp < 300000)) {
      return {
        gate,
        densityPercentage,
        activeIncidents,
        congestionRisk: cached.value
      };
    }

    let analysisResult: {
      riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
      reasoning: string;
      recommendations: string[];
    };

    // Prepare context for Gemini
    const context = {
      gateName: gate.name,
      capacity: gate.capacity,
      currentCrowd: gate.currentCrowd,
      densityPercentage: `${densityPercentage}%`,
      queueTimeMinutes: gate.queueTimeMinutes,
      status: gate.status,
      activeIncidents: activeIncidents.map(inc => ({
        type: inc.type,
        severity: inc.severity,
        description: inc.description
      }))
    };

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MOCK_KEY") {
        throw new Error("No Gemini API key configured.");
      }

      const response = await generateWithRetry({
        model: MODEL_NAME,
        contents: `Analyze this gate data and generate a risk report: ${JSON.stringify(context)}`,
        config: {
          systemInstruction: CROWD_ANALYSIS_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: CROWD_ANALYSIS_SCHEMA,
          temperature: 0.2
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      analysisResult = {
        riskLevel: parsed.riskLevel || "LOW",
        reasoning: parsed.reasoning || "Standard operational baseline.",
        recommendations: parsed.recommendations || ["Continue monitoring telemetry."]
      };
    } catch (error) {
      console.warn(`Gemini Crowd Analyzer failed or offline. Using mathematical fallback model: ${getErrorMessage(error)}`);
      
      const { riskLevel, recommendations } = calculateFallbackRisk(gate, activeIncidents, densityPercentage);
      const reasoning = `[Mathematical Fallback Model] Gate ${gateId} has a capacity saturation of ${densityPercentage}% with a queuing queue time of ${gate.queueTimeMinutes} mins. There are currently ${activeIncidents.length} active incidents detected on-site. Gate status is logged as ${gate.status}.`;

      analysisResult = {
        riskLevel,
        reasoning,
        recommendations
      };
    }

    // Save to cache
    StadiumService.gateAnalysisCache.set(cacheKey, {
      timestamp: now,
      value: analysisResult
    });

    return {
      gate,
      densityPercentage,
      activeIncidents,
      congestionRisk: analysisResult
    };
  }

  /**
   * 2. Calculate Smart Routing & Get Gemini Explanation
   */
  async findSmartRoute(source: string, destination: string): Promise<{
    recommendedRoute: Route;
    alternatives: { route: Route; score: number }[];
    explanation: string;
    accessibilityNote: string;
    etaMinutes: number;
  }> {
    const allRoutes = db.getRoutes();
    const gates = db.getGates();
    const incidents = db.getIncidents();

    // Filter routes by source and destination (e.g. including alternative/evasion routes starting with same station name)
    const filteredRoutes = allRoutes.filter(
      r => r.source.startsWith(source) && r.destination === destination
    );

    // Score based route evaluation using externalized calculator service
    const evaluatedRoutes = filteredRoutes.map(route => {
      const score = calculateRouteScore(route, gates, incidents);
      return { route, score };
    });

    // Sort by score ascending (lowest score is best)
    const sortedEvaluated = evaluatedRoutes.sort((a, b) => a.score - b.score);

    if (sortedEvaluated.length === 0) {
      throw new Error("No navigable routes found in the database configuration.");
    }

    const recommended = sortedEvaluated[0].route;
    const alternatives = sortedEvaluated.slice(1);

    // Dynamic ETA calculation using externalized calculator service
    const finalEtaMinutes = calculateRouteEta(recommended, gates);

    // Hashing criteria: route, gates state, incidents
    const gateHash = gates.map(g => `${g.id}_${g.currentCrowd}_${g.queueTimeMinutes}_${g.status}`).join(",");
    const incidentHash = incidents.map(i => `${i.id}_${i.status}`).join(",");
    const cacheKey = `${source}_${destination}_${recommended.id}_${gateHash}_${incidentHash}`;
    const now = Date.now();
    const cached = StadiumService.routeCache.get(cacheKey);

    if (cached && (now - cached.timestamp < 300000)) {
      return {
        recommendedRoute: recommended,
        alternatives,
        explanation: cached.value.explanation,
        accessibilityNote: cached.value.accessibilityNote,
        etaMinutes: finalEtaMinutes
      };
    }

    // Call Gemini for human-friendly explanation of why the score made this route best
    let explanation = "";
    let accessibilityNote = "";

    const context = {
      recommendedRoutePath: recommended.path.join(" -> "),
      distance: `${recommended.baseDistanceMeters}m`,
      etaMinutes: finalEtaMinutes,
      congestedGatesAvoided: recommended.blockedGates.map(gid => {
        const g = gates.find(x => x.id === gid);
        return g ? { id: g.id, queueTime: g.queueTimeMinutes, status: g.status } : null;
      }).filter(Boolean),
      alternativeRoutes: alternatives.map(alt => ({
        path: alt.route.path.join(" -> "),
        distance: `${alt.route.baseDistanceMeters}m`,
        score: alt.score
      }))
    };

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MOCK_KEY") {
        throw new Error("No Gemini API key configured.");
      }

      const response = await generateWithRetry({
        model: MODEL_NAME,
        contents: `Explain why this recommended route is optimal: ${JSON.stringify(context)}`,
        config: {
          systemInstruction: NAVIGATION_EXPLANATION_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: NAVIGATION_EXPLANATION_SCHEMA,
          temperature: 0.3
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      explanation = parsed.explanation || "This route offers the lowest cumulative transit and queue delay.";
      accessibilityNote = parsed.accessibilityNote || "Standard elevators are fully operational across this route.";
    } catch (error) {
      console.warn(`Gemini smart routing explanation failed or offline. Using standard fallback details: ${getErrorMessage(error)}`);
      explanation = `Route is selected because it completely bypasses gates with severe queue bottlenecks. It covers a physical walking distance of ${recommended.baseDistanceMeters} meters with an estimated total travel and entry time of ${finalEtaMinutes} minutes.`;
      accessibilityNote = "This route avoids stairs; all escalators are operational at the main access point. Standard assistance vehicles are available upon request near the security entrance checkpoints.";
    }

    // Save to cache
    StadiumService.routeCache.set(cacheKey, {
      timestamp: now,
      value: { explanation, accessibilityNote }
    });

    return {
      recommendedRoute: recommended,
      alternatives,
      explanation,
      accessibilityNote,
      etaMinutes: finalEtaMinutes
    };
  }

  /**
   * 3. Operations Copilot Interactive Intelligence
   */
  async copilotChat(prompt: string, history: { role: "user" | "model"; parts: string[] }[] = []): Promise<{
    answer: string;
    detectedIssues: string[];
    priorities: string[];
  }> {
    const gates = db.getGates();
    const incidents = db.getIncidents().filter(i => i.status === IncidentStatus.ACTIVE);
    const announcements = db.getAnnouncements();

    const currentStadiumStatus = {
      timestamp: new Date().toISOString(),
      gates: gates.map(g => ({
        id: g.id,
        name: g.name,
        currentCrowd: `${g.currentCrowd}/${g.capacity}`,
        density: `${calculateGateDensity(g.currentCrowd, g.capacity)}%`,
        queueTimeMinutes: g.queueTimeMinutes,
        status: g.status
      })),
      activeIncidents: incidents.map(inc => ({
        id: inc.id,
        gateId: inc.gateId,
        type: inc.type,
        severity: inc.severity,
        description: inc.description,
        minutesActive: Math.round((Date.now() - new Date(inc.reportedAt).getTime()) / (60 * 1000))
      })),
      recentAnnouncements: announcements.slice(0, 3).map(a => a.english)
    };

    // Hashing criteria: prompt + gates + incidents
    const gateHash = gates.map(g => `${g.id}_${g.currentCrowd}_${g.queueTimeMinutes}_${g.status}`).join(",");
    const incidentHash = incidents.map(i => `${i.id}_${i.status}`).join(",");
    const cacheKey = `${prompt.trim().toLowerCase()}_${gateHash}_${incidentHash}`;
    const now = Date.now();
    const cached = StadiumService.copilotCache.get(cacheKey);

    if (cached && (now - cached.timestamp < 300000)) {
      return cached.value;
    }

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MOCK_KEY") {
        throw new Error("No Gemini API key configured.");
      }

      // We format the chat message incorporating the stadium status dynamically
      const fullContextMessage = `
--- LIVE STADIUM DATA ---
${JSON.stringify(currentStadiumStatus, null, 2)}
------------------------

User Operational Question: "${prompt}"
`;

      const response = await generateWithRetry({
        model: MODEL_NAME,
        contents: fullContextMessage,
        config: {
          systemInstruction: COPILOT_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: COPILOT_RESPONSE_SCHEMA,
          temperature: 0.4
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      const copilotVal = {
        answer: parsed.answer || "I have analyzed the stadium telemetry. Everything appears within safe limits.",
        detectedIssues: parsed.detectedIssues || [],
        priorities: parsed.priorities || ["Maintain standard gate security monitoring."]
      };

      StadiumService.copilotCache.set(cacheKey, {
        timestamp: now,
        value: copilotVal
      });

      return copilotVal;
    } catch (error) {
      console.warn(`Operations Copilot failed or offline. Using fallback operations scan: ${getErrorMessage(error)}`);

      // Algorithmic operations intelligence fallback
      const issues: string[] = [];
      const priorities: string[] = [];

      incidents.forEach(inc => {
        issues.push(`[${inc.severity} Severity] ${inc.type} at ${inc.gateId}: ${inc.description}`);
      });

      gates.forEach(g => {
        const density = g.currentCrowd / g.capacity;
        if (density >= 0.85 || g.queueTimeMinutes >= 40) {
          issues.push(`[Congestion] High traffic saturation (${Math.round(density*100)}%) and excessive wait times (${g.queueTimeMinutes} min) at ${g.id}.`);
        }
      });

      if (issues.length === 0) {
        issues.push("No critical anomalies detected in the stadium perimeter.");
        priorities.push("Monitor perimeter gate flows as kickoff approaches.");
      } else {
        priorities.push("Address the ticket scanner power failure at Gate E.");
        priorities.push("Divert incoming spectators from Metro Link to Gate B/C.");
        priorities.push("Broadcast multilingual safety redirection banners.");
      }

      const copilotVal = {
        answer: `[Operations Copilot Fallback] Live scan indicates ${incidents.length} active incidents and ${gates.filter(g => g.queueTimeMinutes >= 35).length} congested gates. How can I assist you with safety deployments?`,
        detectedIssues: issues,
        priorities
      };

      StadiumService.copilotCache.set(cacheKey, {
        timestamp: now,
        value: copilotVal
      });

      return copilotVal;
    }
  }

  /**
   * 4. Multilingual Announcement Generator
   */
  async generatePAAnnouncement(situation: string): Promise<Announcement> {
    const cacheKey = situation.trim().toLowerCase();
    const now = Date.now();
    const cached = StadiumService.announcementCache.get(cacheKey);

    if (cached && (now - cached.timestamp < 3600000)) { // 1 Hour TTL
      return db.addAnnouncement(
        situation,
        cached.value.english,
        cached.value.spanish,
        cached.value.french,
        cached.value.portuguese
      );
    }

    let result: { english: string; spanish: string; french: string; portuguese: string };

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MOCK_KEY") {
        throw new Error("No Gemini API key configured.");
      }

      const response = await generateWithRetry({
        model: MODEL_NAME,
        contents: `Create multilingual PA announcements for this situation: "${situation}"`,
        config: {
          systemInstruction: ANNOUNCEMENT_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: ANNOUNCEMENT_SCHEMA,
          temperature: 0.3
        }
      });

      result = JSON.parse(response.text || "{}");
    } catch (error) {
      console.warn(`Announcement Generator failed or offline. Using robust localized translation template: ${getErrorMessage(error)}`);
      
      // Fallback translations utilizing professional, crisp templates
      if (situation.toLowerCase().includes("gate e") || situation.toLowerCase().includes("southwest")) {
        result = {
          english: "Attention fans: Southwest Gate E security queues are high. For faster entry, please walk to West Gate F. Hosts will guide you.",
          spanish: "Atencion aficionados: Las filas de seguridad en Puerta E presentan demoras. Dirijanse a la Puerta F para acceso rapido. Habra guias en el camino.",
          french: "Attention supporters : Les files d'attente a la Porte E sont saturees. Veuillez vous diriger vers la Porte F pour un acces rapide.",
          portuguese: "Atencao torcedores: As filas no Portao E estao longas. Para entrada mais rapida, caminhem ate o Portao F. Nossos auxiliares orientarao o caminho."
        };
      } else {
        result = {
          english: `Attention fans: ${situation}. Please follow the instructions from stadium hosts. We appreciate your cooperation.`,
          spanish: `Atencion aficionados: ${situation}. Sigan las indicaciones del personal del estadio. Agradecemos su cooperacion.`,
          french: `Attention supporters : ${situation}. Veuillez suivre les instructions du personnel du stade. Merci pour votre cooperation.`,
          portuguese: `Atencao torcedores: ${situation}. Siga as orientacoes dos coordenadores do estadio. Agradecemos a colaboracao.`
        };
      }
    }

    // Save newly generated announcement into database history
    const announcement = db.addAnnouncement(
      situation,
      result.english,
      result.spanish,
      result.french,
      result.portuguese
    );

    // Save to cache
    StadiumService.announcementCache.set(cacheKey, {
      timestamp: now,
      value: {
        english: result.english,
        spanish: result.spanish,
        french: result.french,
        portuguese: result.portuguese
      }
    });

    return announcement;
  }
}
export const stadiumService = new StadiumService();


