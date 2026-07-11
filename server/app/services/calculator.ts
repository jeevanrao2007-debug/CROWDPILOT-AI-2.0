import { Gate, GateStatus, Incident, IncidentSeverity, IncidentStatus, Route } from "../models/stadium.js";

/**
 * CrowdPilot AI - Deterministic Operations Calculator
 * Handles all mathematical and algorithmic tasks for the smart stadium.
 * Designed to separate structured logic from LLM generation layers.
 */

// Constants for Route Scoring Penalties
const CONGESTION_PENALTIES = [
  { minDensity: 0.9, penalty: 1200 },
  { minDensity: 0.75, penalty: 600 },
  { minDensity: 0.5, penalty: 200 },
];

const GATE_STATUS_PENALTIES: Record<GateStatus, number> = {
  [GateStatus.CLOSED]: 100000,
  [GateStatus.RESTRICTED]: 2000,
  [GateStatus.OPEN]: 0,
};

const INCIDENT_SEVERITY_PENALTIES: Record<IncidentSeverity, number> = {
  [IncidentSeverity.CRITICAL]: 10000,
  [IncidentSeverity.HIGH]: 4000,
  [IncidentSeverity.MEDIUM]: 1500,
  [IncidentSeverity.LOW]: 400,
};

const WALK_SPEED_MPS = 1.2;
const QUEUE_PENALTY_MULTIPLIER = 25;

/**
 * Calculates the exact crowd density saturation percentage for a gate.
 */
export function calculateGateDensity(currentCrowd: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Math.round((currentCrowd / capacity) * 100);
}

/**
 * Calculates density penalty for route scoring based on capacity saturation.
 */
function getDensityPenalty(currentCrowd: number, capacity: number): number {
  if (capacity <= 0) return 0;
  const density = currentCrowd / capacity;
  const match = CONGESTION_PENALTIES.find((level) => density >= level.minDensity);
  return match ? match.penalty : 0;
}

/**
 * Sums up penalties for active incidents near a given gate.
 */
function getGateIncidentsPenalty(incidents: Incident[], gateId: string): number {
  return incidents
    .filter((inc) => inc.gateId === gateId && inc.status === IncidentStatus.ACTIVE)
    .reduce((sum, inc) => sum + (INCIDENT_SEVERITY_PENALTIES[inc.severity] || 0), 0);
}

/**
 * Scores a route path based on physical walking distance, queue times, density,
 * gate restrictions, and active perimeter incidents.
 * A lower score represents an optimal and faster path.
 */
export function calculateRouteScore(
  route: Route,
  gates: Gate[],
  incidents: Incident[]
): number {
  let score = route.baseDistanceMeters;

  for (const gateId of route.blockedGates) {
    const gate = gates.find((g) => g.id === gateId);
    if (!gate) continue;

    score += getDensityPenalty(gate.currentCrowd, gate.capacity);
    score += gate.queueTimeMinutes * QUEUE_PENALTY_MULTIPLIER;
    score += GATE_STATUS_PENALTIES[gate.status] || 0;
    score += getGateIncidentsPenalty(incidents, gateId);
  }

  return score;
}

/**
 * Dynamically estimates the expected transit + queue ETA in minutes.
 * Assumes a default walking speed of 1.2 m/s.
 */
export function calculateRouteEta(route: Route, gates: Gate[]): number {
  const baseWalkTimeMinutes = route.baseDistanceMeters / WALK_SPEED_MPS / 60;
  let maxQueueDelay = 0;

  for (const gateId of route.blockedGates) {
    const gate = gates.find((g) => g.id === gateId);
    if (gate) {
      maxQueueDelay = Math.max(maxQueueDelay, gate.queueTimeMinutes);
    }
  }

  return Math.round(baseWalkTimeMinutes + maxQueueDelay);
}

// Thresholds for Fallback Risk Levels
const QUEUE_CRITICAL_MINS = 45;
const DENSITY_CRITICAL_PERCENT = 95;
const QUEUE_HIGH_MINS = 30;
const DENSITY_HIGH_PERCENT = 80;
const QUEUE_MEDIUM_MINS = 15;
const DENSITY_MEDIUM_PERCENT = 60;

/**
 * Calculates a structured fallback operational risk and sequence recommendations
 * when the external AI engine is offline.
 */
export function calculateFallbackRisk(
  gate: Gate,
  activeIncidents: Incident[],
  densityPercentage: number
): {
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  recommendations: string[];
} {
  if (gate.status === GateStatus.CLOSED) {
    return {
      riskLevel: "CRITICAL",
      recommendations: [
        "Redirect all incoming supporters immediately via stadium PA.",
        "Deploy physical barricades and 5 safety hosts to direct foot traffic.",
      ],
    };
  }

  const hasHighSeverityIncident = activeIncidents.some(
    (i) => i.severity === IncidentSeverity.CRITICAL || i.severity === IncidentSeverity.HIGH
  );

  if (gate.queueTimeMinutes >= QUEUE_CRITICAL_MINS || densityPercentage >= DENSITY_CRITICAL_PERCENT || hasHighSeverityIncident) {
    return {
      riskLevel: "CRITICAL",
      recommendations: [
        "Halt metro shuttle boarding partially to meter influx rate.",
        "Redirect incoming supporters to adjacent low-density gates.",
        "Dispatch 4 emergency technician volunteers to assist gate personnel.",
      ],
    };
  }

  if (gate.queueTimeMinutes >= QUEUE_HIGH_MINS || densityPercentage >= DENSITY_HIGH_PERCENT) {
    return {
      riskLevel: "HIGH",
      recommendations: [
        "Utilize secondary perimeter check-lanes to expedite ticketing.",
        "Deploy 3 crowd flow hosts to manage queuing behavior.",
      ],
    };
  }

  if (gate.queueTimeMinutes >= QUEUE_MEDIUM_MINS || densityPercentage >= DENSITY_MEDIUM_PERCENT) {
    return {
      riskLevel: "MEDIUM",
      recommendations: [
        "Ensure all turnstile check points are active.",
        "Maintain standard security patrol monitoring.",
      ],
    };
  }

  return {
    riskLevel: "LOW",
    recommendations: ["Gate is operating well within optimal safety bounds."],
  };
}
