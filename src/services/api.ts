import { StadiumState, Gate, Incident, Announcement, GateAnalysis, NavigationResult, CopilotResponse, GateStatus, IncidentSeverity } from "../types/index.js";

const BASE_URL = "/api/stadium";

/**
 * Shared operator token for write operations.
 * Matches OPERATOR_API_TOKEN environment variable on the server side.
 * The default value is the hackathon/judging fallback token.
 */
const OPERATOR_TOKEN = "crowdpilot_judge_token_2026";

const AUTH_HEADERS = {
  "Authorization": `Bearer ${OPERATOR_TOKEN}`,
};

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
    });

    const body = await res.json() as { success: boolean; error?: string; data?: T };
    if (!res.ok) {
      throw new Error(body.error || `HTTP error! status: ${res.status}`);
    }

    if (body.success === false) {
      throw new Error(body.error || "Request failed.");
    }

    return (body.data !== undefined ? body.data : body) as T;
  } catch (error: unknown) {
    console.error(`API Error calling ${endpoint}:`, error);
    throw error;
  }
}

/** Authenticated request wrapper for write operations (POST/PUT/DELETE). */
async function authRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  return request<T>(endpoint, {
    ...options,
    headers: {
      ...(options?.headers || {}),
      ...AUTH_HEADERS,
    },
  });
}

export const stadiumApi = {
  /**
   * Stadium Operations / Operational Intelligence: fetch complete live stadium state
   */
  getStadiumState: (): Promise<StadiumState> => {
    return request<StadiumState>("/state");
  },

  /**
   * Crowd Management: trigger AI risk analysis for a specific gate
   */
  analyzeGate: (gateId: string): Promise<GateAnalysis> => {
    return request<GateAnalysis>("/analyze-gate", {
      method: "POST",
      body: JSON.stringify({ gateId }),
    });
  },

  /**
   * Smart Navigation / Accessibility: request safest route recommendation
   */
  findRoute: (source: string, destination: string): Promise<NavigationResult> => {
    return request<NavigationResult>("/navigate", {
      method: "POST",
      body: JSON.stringify({ source, destination }),
    });
  },

  /**
   * Real-Time Decision Support: ask Operations Copilot for prioritized actions
   */
  askCopilot: (prompt: string): Promise<CopilotResponse> => {
    return request<CopilotResponse>("/copilot", {
      method: "POST",
      body: JSON.stringify({ prompt }),
    });
  },

  /**
   * Multilingual Assistance: generate supporter-facing PA copy [AUTH REQUIRED]
   */
  generateAnnouncement: (situation: string): Promise<Announcement> => {
    return authRequest<Announcement>("/generate-announcement", {
      method: "POST",
      body: JSON.stringify({ situation }),
    });
  },

  /**
   * Stadium Operations: update gate telemetry for demo simulation [AUTH REQUIRED]
   */
  updateGateTelemetry: (
    gateId: string,
    currentCrowd?: number,
    queueTimeMinutes?: number,
    status?: GateStatus
  ): Promise<Gate> => {
    return authRequest<Gate>("/update-gate", {
      method: "POST",
      body: JSON.stringify({ gateId, currentCrowd, queueTimeMinutes, status }),
    });
  },

  /**
   * Crowd Management / Real-Time Decision Support: report a perimeter incident [AUTH REQUIRED]
   */
  reportIncident: (
    gateId: string,
    type: string,
    severity: IncidentSeverity,
    description: string
  ): Promise<Incident> => {
    return authRequest<Incident>("/report-incident", {
      method: "POST",
      body: JSON.stringify({ gateId, type, severity, description }),
    });
  },

  /**
   * Real-Time Decision Support: resolve an incident from the operator queue [AUTH REQUIRED]
   */
  resolveIncident: (incidentId: string): Promise<Incident> => {
    return authRequest<Incident>("/resolve-incident", {
      method: "POST",
      body: JSON.stringify({ incidentId }),
    });
  },

  /**
   * Onboarding: reset demo data to FIFA World Cup seed scenario [AUTH REQUIRED]
   */
  resetState: (): Promise<{ success: boolean; message: string }> => {
    return authRequest<{ success: boolean; message: string }>("/reset", {
      method: "POST",
    });
  },
};
export default stadiumApi;
