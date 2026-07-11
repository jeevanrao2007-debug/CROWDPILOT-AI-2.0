import { db } from "../core/db.js";
import { aiService } from "./aiService.js";
import { OperationsCache } from "./cacheService.js";
import { calculateGateDensity, calculateRouteScore, calculateRouteEta } from "./calculator.js";
import { Gate, Incident, IncidentStatus, Route, Announcement } from "../models/stadium.js";

interface GateAnalysisResult {
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  reasoning: string;
  recommendations: string[];
}

interface RouteExplanationResult {
  explanation: string;
  accessibilityNote: string;
}

interface CopilotChatResult {
  answer: string;
  detectedIssues: string[];
  priorities: string[];
}

interface AnnouncementResult {
  english: string;
  spanish: string;
  french: string;
  portuguese: string;
}

const DEFAULT_CACHE_TTL_MS = 300_000; // 5 minutes
const ANNOUNCEMENT_CACHE_TTL_MS = 3_600_000; // 1 hour
const SWEEP_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * CrowdPilot AI - Stadium Operations Service orchestrator.
 * Follows Single Responsibility Principle (SRP) by delegating AI content logic
 * to AIService and generic TTL-aware caching to OperationsCache.
 */
export class StadiumService {
  private static gateAnalysisCache = new OperationsCache<GateAnalysisResult>(DEFAULT_CACHE_TTL_MS);
  private static routeCache = new OperationsCache<RouteExplanationResult>(DEFAULT_CACHE_TTL_MS);
  private static copilotCache = new OperationsCache<CopilotChatResult>(DEFAULT_CACHE_TTL_MS);
  private static announcementCache = new OperationsCache<AnnouncementResult>(ANNOUNCEMENT_CACHE_TTL_MS);

  static {
    const sweep = () => {
      StadiumService.gateAnalysisCache.sweep();
      StadiumService.routeCache.sweep();
      StadiumService.copilotCache.sweep();
      StadiumService.announcementCache.sweep();
    };
    const timer = setInterval(sweep, SWEEP_INTERVAL_MS);
    if (typeof timer === "object" && "unref" in timer) timer.unref();
  }

  /**
   * Calculates congestion and risk level for a gate, utilizing cache or Gemini API.
   */
  async analyzeGateCrowd(gateId: string): Promise<{
    gate: Gate;
    densityPercentage: number;
    activeIncidents: Incident[];
    congestionRisk: GateAnalysisResult;
  }> {
    const gate = db.getGate(gateId);
    if (!gate) throw new Error(`Gate ${gateId} not found.`);

    const densityPercentage = calculateGateDensity(gate.currentCrowd, gate.capacity);
    const activeIncidents = db.getIncidents().filter(
      (inc) => inc.gateId === gateId && inc.status === IncidentStatus.ACTIVE
    );

    const incidentHash = activeIncidents.map((i) => `${i.id}_${i.severity}`).join(",");
    const cacheKey = `${gateId}_${gate.currentCrowd}_${gate.queueTimeMinutes}_${gate.status}_${incidentHash}`;
    
    const cached = StadiumService.gateAnalysisCache.get(cacheKey);
    if (cached) {
      return { gate, densityPercentage, activeIncidents, congestionRisk: cached };
    }

    const congestionRisk = await aiService.analyzeGate(gate, activeIncidents, densityPercentage);
    StadiumService.gateAnalysisCache.set(cacheKey, congestionRisk);

    return { gate, densityPercentage, activeIncidents, congestionRisk };
  }

  /**
   * Evaluates smart route options, detour logic, and human-friendly route explanations.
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

    const filteredRoutes = allRoutes.filter(
      (r) => r.source.startsWith(source) && r.destination === destination
    );

    const evaluatedRoutes = filteredRoutes.map((route) => ({
      route,
      score: calculateRouteScore(route, gates, incidents),
    }));

    const sortedEvaluated = evaluatedRoutes.sort((a, b) => a.score - b.score);
    if (sortedEvaluated.length === 0) {
      throw new Error("No navigable routes found in the database configuration.");
    }

    const recommended = sortedEvaluated[0].route;
    const alternatives = sortedEvaluated.slice(1);
    const finalEtaMinutes = calculateRouteEta(recommended, gates);

    const gateHash = gates.map((g) => `${g.id}_${g.currentCrowd}_${g.queueTimeMinutes}_${g.status}`).join(",");
    const incidentHash = incidents.map((i) => `${i.id}_${i.status}`).join(",");
    const cacheKey = `${source}_${destination}_${recommended.id}_${gateHash}_${incidentHash}`;

    const cached = StadiumService.routeCache.get(cacheKey);
    if (cached) {
      return {
        recommendedRoute: recommended,
        alternatives,
        explanation: cached.explanation,
        accessibilityNote: cached.accessibilityNote,
        etaMinutes: finalEtaMinutes,
      };
    }

    const explanationObj = await aiService.explainRoute(recommended, gates, alternatives, finalEtaMinutes);
    StadiumService.routeCache.set(cacheKey, explanationObj);

    return {
      recommendedRoute: recommended,
      alternatives,
      explanation: explanationObj.explanation,
      accessibilityNote: explanationObj.accessibilityNote,
      etaMinutes: finalEtaMinutes,
    };
  }

  /**
   * Queries operations copilot chat for decisions, priorities, and issues.
   */
  async copilotChat(prompt: string): Promise<{
    answer: string;
    detectedIssues: string[];
    priorities: string[];
  }> {
    const gates = db.getGates();
    const incidents = db.getIncidents().filter((i) => i.status === IncidentStatus.ACTIVE);
    const announcements = db.getAnnouncements();

    const gateHash = gates.map((g) => `${g.id}_${g.currentCrowd}_${g.queueTimeMinutes}_${g.status}`).join(",");
    const incidentHash = incidents.map((i) => `${i.id}_${i.status}`).join(",");
    const cacheKey = `${prompt.trim().toLowerCase()}_${gateHash}_${incidentHash}`;

    const cached = StadiumService.copilotCache.get(cacheKey);
    if (cached) return cached;

    const result = await aiService.chatCopilot(prompt, gates, incidents, announcements);
    StadiumService.copilotCache.set(cacheKey, result);

    return result;
  }

  /**
   * Translates current emergency safety situations into 4 languages.
   */
  async generatePAAnnouncement(situation: string): Promise<Announcement> {
    const cacheKey = situation.trim().toLowerCase();
    const cached = StadiumService.announcementCache.get(cacheKey);

    if (cached) {
      return db.addAnnouncement(
        situation,
        cached.english,
        cached.spanish,
        cached.french,
        cached.portuguese
      );
    }

    const result = await aiService.generateAnnouncement(situation);
    
    const announcement = db.addAnnouncement(
      situation,
      result.english,
      result.spanish,
      result.french,
      result.portuguese
    );

    StadiumService.announcementCache.set(cacheKey, result);
    return announcement;
  }
}

export const stadiumService = new StadiumService();
export default stadiumService;
