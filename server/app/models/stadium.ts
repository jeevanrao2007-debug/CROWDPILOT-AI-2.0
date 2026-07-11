/**
 * CrowdPilot AI - Stadium Domain Models
 * For FIFA World Cup 2026 Tournament Operations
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
  id: string; // e.g. "Gate A"
  name: string;
  capacity: number; // e.g. 15000
  currentCrowd: number; // e.g. 12000
  queueTimeMinutes: number; // e.g. 45
  status: GateStatus;
  location: { x: number; y: number }; // Relative positions for vector map rendering
}

export interface Incident {
  id: string;
  gateId: string;
  type: string; // e.g. "Scanner Malfunction", "Bag Check Delay"
  severity: IncidentSeverity;
  description: string;
  reportedAt: string; // ISO date string
  status: IncidentStatus;
}

export interface Route {
  id: string;
  source: string; // e.g. "West Transit Hub"
  destination: string; // e.g. "Section 104"
  path: string[]; // Ordered list of node names or gate names, e.g. ["West Gate A", "Concourse North", "Section 104"]
  blockedGates: string[]; // Gates that this route would naturally pass, but might be affected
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
