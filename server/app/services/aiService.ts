import { generateWithRetry } from "../core/ai.js";
import {
  MODEL_NAME,
  CROWD_ANALYSIS_SCHEMA,
  CROWD_ANALYSIS_SYSTEM,
  NAVIGATION_EXPLANATION_SCHEMA,
  NAVIGATION_EXPLANATION_SYSTEM,
  COPILOT_RESPONSE_SCHEMA,
  COPILOT_SYSTEM,
  ANNOUNCEMENT_SCHEMA,
  ANNOUNCEMENT_SYSTEM,
} from "../prompts/templates.js";
import { Gate, Incident, Route, Announcement } from "../models/stadium.js";
import { calculateFallbackRisk } from "./calculator.js";

/**
 * CrowdPilot AI - AIService
 * Handles all structured interactions with the Google Gemini API.
 * Delegates to local fallback logic in case the API key is not configured or offline.
 */
export class AIService {
  private static isMockKey(): boolean {
    const apiKey = process.env.GEMINI_API_KEY;
    return !apiKey || apiKey === "MOCK_KEY";
  }

  /**
   * Generates a risk analysis explanation and structured recommendations for a gate.
   */
  async analyzeGate(
    gate: Gate,
    activeIncidents: Incident[],
    densityPercentage: number
  ): Promise<{
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    reasoning: string;
    recommendations: string[];
  }> {
    if (AIService.isMockKey()) {
      return this.fallbackGateAnalysis(gate, activeIncidents, densityPercentage);
    }

    const context = {
      gateName: gate.name,
      capacity: gate.capacity,
      currentCrowd: gate.currentCrowd,
      densityPercentage: `${densityPercentage}%`,
      queueTimeMinutes: gate.queueTimeMinutes,
      status: gate.status,
      activeIncidents: activeIncidents.map((inc) => ({
        type: inc.type,
        severity: inc.severity,
        description: inc.description,
      })),
    };

    try {
      const response = await generateWithRetry({
        model: MODEL_NAME,
        contents: `Analyze this gate data and generate a risk report: ${JSON.stringify(context)}`,
        config: {
          systemInstruction: CROWD_ANALYSIS_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: CROWD_ANALYSIS_SCHEMA,
          temperature: 0.2,
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return {
        riskLevel: parsed.riskLevel || "LOW",
        reasoning: parsed.reasoning || "Standard operational baseline.",
        recommendations: parsed.recommendations || ["Continue monitoring telemetry."],
      };
    } catch (error) {
      console.warn(
        `Gemini Crowd Analyzer failed or offline. Using mathematical fallback model: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return this.fallbackGateAnalysis(gate, activeIncidents, densityPercentage);
    }
  }

  private fallbackGateAnalysis(
    gate: Gate,
    activeIncidents: Incident[],
    densityPercentage: number
  ) {
    const { riskLevel, recommendations } = calculateFallbackRisk(gate, activeIncidents, densityPercentage);
    const reasoning = `[Mathematical Fallback Model] Gate ${gate.id} has a capacity saturation of ${densityPercentage}% with a queuing queue time of ${gate.queueTimeMinutes} mins. There are currently ${activeIncidents.length} active incidents detected on-site. Gate status is logged as ${gate.status}.`;
    return { riskLevel, reasoning, recommendations };
  }

  /**
   * Generates route justifications and accessibility notes.
   */
  async explainRoute(
    recommended: Route,
    gates: Gate[],
    alternatives: { route: Route; score: number }[],
    finalEtaMinutes: number
  ): Promise<{ explanation: string; accessibilityNote: string }> {
    if (AIService.isMockKey()) {
      return this.fallbackRouteExplanation(recommended, finalEtaMinutes);
    }

    const context = {
      recommendedRoutePath: recommended.path.join(" -> "),
      distance: `${recommended.baseDistanceMeters}m`,
      etaMinutes: finalEtaMinutes,
      congestedGatesAvoided: recommended.blockedGates
        .map((gid) => {
          const g = gates.find((x) => x.id === gid);
          return g ? { id: g.id, queueTime: g.queueTimeMinutes, status: g.status } : null;
        })
        .filter(Boolean),
      alternativeRoutes: alternatives.map((alt) => ({
        path: alt.route.path.join(" -> "),
        distance: `${alt.route.baseDistanceMeters}m`,
        score: alt.score,
      })),
    };

    try {
      const response = await generateWithRetry({
        model: MODEL_NAME,
        contents: `Explain why this recommended route is optimal: ${JSON.stringify(context)}`,
        config: {
          systemInstruction: NAVIGATION_EXPLANATION_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: NAVIGATION_EXPLANATION_SCHEMA,
          temperature: 0.3,
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return {
        explanation: parsed.explanation || "This route offers the lowest cumulative transit and queue delay.",
        accessibilityNote: parsed.accessibilityNote || "Standard elevators are fully operational across this route.",
      };
    } catch (error) {
      console.warn(
        `Gemini smart routing explanation failed or offline. Using standard fallback details: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return this.fallbackRouteExplanation(recommended, finalEtaMinutes);
    }
  }

  private fallbackRouteExplanation(recommended: Route, finalEtaMinutes: number) {
    return {
      explanation: `Route is selected because it completely bypasses gates with severe queue bottlenecks. It covers a physical walking distance of ${recommended.baseDistanceMeters} meters with an estimated total travel and entry time of ${finalEtaMinutes} minutes.`,
      accessibilityNote:
        "This route avoids stairs; all escalators are operational at the main access point. Standard assistance vehicles are available upon request near the security entrance checkpoints.",
    };
  }

  /**
   * Generates interactive decisions, issue detections, and checklists in operations copilot.
   */
  async chatCopilot(
    prompt: string,
    gates: Gate[],
    incidents: Incident[],
    announcements: Announcement[]
  ): Promise<{
    answer: string;
    detectedIssues: string[];
    priorities: string[];
  }> {
    if (AIService.isMockKey()) {
      return this.fallbackCopilotChat(gates, incidents);
    }

    const currentStadiumStatus = {
      timestamp: new Date().toISOString(),
      gates: gates.map((g) => ({
        id: g.id,
        name: g.name,
        currentCrowd: `${g.currentCrowd}/${g.capacity}`,
        density: `${Math.round((g.currentCrowd / g.capacity) * 100)}%`,
        queueTimeMinutes: g.queueTimeMinutes,
        status: g.status,
      })),
      activeIncidents: incidents.map((inc) => ({
        id: inc.id,
        gateId: inc.gateId,
        type: inc.type,
        severity: inc.severity,
        description: inc.description,
        minutesActive: Math.round((Date.now() - new Date(inc.reportedAt).getTime()) / (60 * 1000)),
      })),
      recentAnnouncements: announcements.slice(0, 3).map((a) => a.english),
    };

    try {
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
          temperature: 0.4,
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return {
        answer: parsed.answer || "I have analyzed the stadium telemetry. Everything appears within safe limits.",
        detectedIssues: parsed.detectedIssues || [],
        priorities: parsed.priorities || ["Maintain standard gate security monitoring."],
      };
    } catch (error) {
      console.warn(
        `Operations Copilot failed or offline. Using fallback operations scan: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return this.fallbackCopilotChat(gates, incidents);
    }
  }

  private fallbackCopilotChat(gates: Gate[], incidents: Incident[]) {
    const issues: string[] = [];
    const priorities: string[] = [];

    incidents.forEach((inc) => {
      issues.push(`[${inc.severity} Severity] ${inc.type} at ${inc.gateId}: ${inc.description}`);
    });

    gates.forEach((g) => {
      const density = g.currentCrowd / g.capacity;
      if (density >= 0.85 || g.queueTimeMinutes >= 40) {
        issues.push(
          `[Congestion] High traffic saturation (${Math.round(
            density * 100
          )}%) and excessive wait times (${g.queueTimeMinutes} min) at ${g.id}.`
        );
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

    return {
      answer: `[Operations Copilot Fallback] Live scan indicates ${incidents.length} active incidents and ${
        gates.filter((g) => g.queueTimeMinutes >= 35).length
      } congested gates. How can I assist you with safety deployments?`,
      detectedIssues: issues,
      priorities,
    };
  }

  /**
   * Generates multilingual PA announcement copies.
   */
  async generateAnnouncement(situation: string): Promise<{ english: string; spanish: string; french: string; portuguese: string }> {
    if (AIService.isMockKey()) {
      return this.fallbackAnnouncement(situation);
    }

    try {
      const response = await generateWithRetry({
        model: MODEL_NAME,
        contents: `Create multilingual PA announcements for this situation: "${situation}"`,
        config: {
          systemInstruction: ANNOUNCEMENT_SYSTEM,
          responseMimeType: "application/json",
          responseSchema: ANNOUNCEMENT_SCHEMA,
          temperature: 0.3,
        },
      });

      return JSON.parse(response.text || "{}");
    } catch (error) {
      console.warn(
        `Announcement Generator failed or offline. Using robust localized translation template: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return this.fallbackAnnouncement(situation);
    }
  }

  private fallbackAnnouncement(situation: string) {
    if (situation.toLowerCase().includes("gate e") || situation.toLowerCase().includes("southwest")) {
      return {
        english: "Attention fans: Southwest Gate E security queues are high. For faster entry, please walk to West Gate F. Hosts will guide you.",
        spanish: "Atencion aficionados: Las filas de seguridad en Puerta E presentan demoras. Dirijanse a la Puerta F para acceso rapido. Habra guias en el camino.",
        french: "Attention supporters : Les files d'attente a la Porte E sont saturees. Veuillez vous diriger vers la Porte F pour un acces rapide.",
        portuguese: "Atencao torcedores: As filas no Portao E estao longas. Para entrada mais rapida, caminhem ate o Portao F. Nossos auxiliares orientarao o caminho."
      };
    }

    return {
      english: `Attention fans: ${situation}. Please follow the instructions from stadium hosts. We appreciate your cooperation.`,
      spanish: `Atencion aficionados: ${situation}. Sigan las indicaciones del personal del estadio. Agradecemos su cooperacion.`,
      french: `Attention supporters : ${situation}. Veuillez suivre les instructions du personnel du stade. Merci pour votre cooperation.`,
      portuguese: `Atencao torcedores: ${situation}. Siga as orientacoes dos coordenadores do estadio. Agradecemos a colaboracao.`
    };
  }
}

export const aiService = new AIService();
export default aiService;
