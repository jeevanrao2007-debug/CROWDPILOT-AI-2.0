/**
 * CrowdPilot AI - Client Side Domain Models
 */

export enum GateStatus {
  OPEN = "OPEN",
  CLOSED = "CLOSED",
  RESTRICTED = "RESTRICTED",
}

export enum IncidentSeverity {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  CRITICAL = "CRITICAL",
}

export enum IncidentStatus {
  ACTIVE = "ACTIVE",
  RESOLVED = "RESOLVED",
}

export interface Gate {
  id: string;
  name: string;
  capacity: number;
  currentCrowd: number;
  queueTimeMinutes: number;
  status: GateStatus;
  location: { x: number; y: number };
}

export interface Incident {
  id: string;
  gateId: string;
  type: string;
  severity: IncidentSeverity;
  description: string;
  reportedAt: string;
  status: IncidentStatus;
}

export interface Route {
  id: string;
  source: string;
  destination: string;
  path: string[];
  blockedGates: string[];
  baseDistanceMeters: number;
}

export interface Announcement {
  id: string;
  situation: string;
  createdAt: string;
  english: string;
  spanish: string;
  french: string;
  portuguese: string;
}

export interface StadiumState {
  gates: Gate[];
  incidents: Incident[];
  routes: Route[];
  announcements: Announcement[];
}

export interface GateAnalysis {
  gate: Gate;
  densityPercentage: number;
  activeIncidents: Incident[];
  congestionRisk: {
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    reasoning: string;
    recommendations: string[];
  };
}

export interface NavigationResult {
  recommendedRoute: Route;
  alternatives: { route: Route; score: number }[];
  explanation: string;
  accessibilityNote: string;
  etaMinutes: number;
}

export interface CopilotResponse {
  answer: string;
  detectedIssues: string[];
  priorities: string[];
}
