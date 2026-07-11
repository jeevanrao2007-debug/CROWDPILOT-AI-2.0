import { Gate, GateStatus, Incident, IncidentSeverity, IncidentStatus, Route } from "../models/stadium.js";

/**
 * CrowdPilot AI - Deterministic Operations Calculator
 * Handles all mathematical and algorithmic tasks for the smart stadium.
 * Designed to separate structured logic from LLM generation layers.
 */

/**
 * Calculates the exact crowd density saturation percentage for a gate.
 * @param currentCrowd - The current number of supporters at the gate.
 * @param capacity - The maximum flow capacity of the gate.
 * @returns Rounded density saturation percentage (0 to 100+).
 */
export function calculateGateDensity(currentCrowd: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Math.round((currentCrowd / capacity) * 100);
}

/**
 * Scores a route path based on physical walking distance, queue times, density,
 * gate restrictions, and active perimeter incidents.
 * A lower score represents an optimal and faster path.
 * 
 * @param route - The route model to score.
 * @param gates - The current live gates state list.
 * @param incidents - The active incident logs.
 * @returns The calculated composite difficulty score.
 */
export function calculateRouteScore(
  route: Route,
  gates: Gate[],
  incidents: Incident[]
): number {
  let score = route.baseDistanceMeters; // Base difficulty is physical walking distance in meters

  route.blockedGates.forEach((gateId) => {
    const gate = gates.find((g) => g.id === gateId);
    if (!gate) return;

    // 1. Crowd density penalty (severely bottlenecked gates add physical evasion penalty)
    const density = gate.capacity > 0 ? gate.currentCrowd / gate.capacity : 0;
    if (density >= 0.9) {
      score += 1200; // Extreme congestion penalty equivalent to +1200m walking detour
    } else if (density >= 0.75) {
      score += 600;  // Medium penalty
    } else if (density >= 0.5) {
      score += 200;  // Light penalty
    }

    // 2. Queue time penalty (1 minute queue wait = 25 meters penalty equivalent)
    score += gate.queueTimeMinutes * 25;

    // 3. Gate structural status penalties
    if (gate.status === GateStatus.CLOSED) {
      score += 100000; // Completely blocked, route becomes highly discouraged/unusable
    } else if (gate.status === GateStatus.RESTRICTED) {
      score += 2000;   // Divert unless absolutely necessary
    }

    // 4. Perimeter incident penalties based on active alert severities
    const activeGateIncidents = incidents.filter(
      (inc) => inc.gateId === gateId && inc.status === IncidentStatus.ACTIVE
    );

    activeGateIncidents.forEach((inc) => {
      switch (inc.severity) {
        case IncidentSeverity.CRITICAL:
          score += 10000;
          break;
        case IncidentSeverity.HIGH:
          score += 4000;
          break;
        case IncidentSeverity.MEDIUM:
          score += 1500;
          break;
        case IncidentSeverity.LOW:
          score += 400;
          break;
      }
    });
  });

  return score;
}

/**
 * Dynamically estimates the expected transit + queue ETA in minutes.
 * Assumes a default walking speed of 1.2 m/s.
 * 
 * @param route - The selected route.
 * @param gates - The current live gates state list.
 * @returns Expected travel time in minutes.
 */
export function calculateRouteEta(route: Route, gates: Gate[]): number {
  const avgWalkSpeedMps = 1.2;
  const baseWalkTimeMinutes = route.baseDistanceMeters / avgWalkSpeedMps / 60;

  // Expected queue delay is the maximum queue time of any gate we must pass through
  let maxQueueDelay = 0;
  route.blockedGates.forEach((gateId) => {
    const gate = gates.find((g) => g.id === gateId);
    if (gate) {
      maxQueueDelay = Math.max(maxQueueDelay, gate.queueTimeMinutes);
    }
  });

  return Math.round(baseWalkTimeMinutes + maxQueueDelay);
}

/**
 * Calculates a structured fallback operational risk and sequence recommendations
 * when the external AI engine is offline.
 * 
 * @param gate - Target gate.
 * @param activeIncidents - List of active incidents at this gate.
 * @param densityPercentage - Calculated crowd density.
 * @returns Risk level and tactical step recommendations.
 */
export function calculateFallbackRisk(
  gate: Gate,
  activeIncidents: Incident[],
  densityPercentage: number
): {
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  recommendations: string[];
} {
  let riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" = "LOW";
  const recommendations: string[] = [];

  if (gate.status === GateStatus.CLOSED) {
    riskLevel = "CRITICAL";
    recommendations.push("Redirect all incoming supporters immediately via stadium PA.");
    recommendations.push("Deploy physical barricades and 5 safety hosts to direct foot traffic.");
  } else if (
    gate.queueTimeMinutes >= 45 ||
    densityPercentage >= 95 ||
    activeIncidents.some((i) => i.severity === IncidentSeverity.CRITICAL || i.severity === IncidentSeverity.HIGH)
  ) {
    riskLevel = "CRITICAL";
    recommendations.push("Halt metro shuttle boarding partially to meter influx rate.");
    recommendations.push("Redirect incoming supporters to adjacent low-density gates.");
    recommendations.push("Dispatch 4 emergency technician volunteers to assist gate personnel.");
  } else if (gate.queueTimeMinutes >= 30 || densityPercentage >= 80) {
    riskLevel = "HIGH";
    recommendations.push("Utilize secondary perimeter check-lanes to expedite ticketing.");
    recommendations.push("Deploy 3 crowd flow hosts to manage queuing behavior.");
  } else if (gate.queueTimeMinutes >= 15 || densityPercentage >= 60) {
    riskLevel = "MEDIUM";
    recommendations.push("Ensure all turnstile check points are active.");
    recommendations.push("Maintain standard security patrol monitoring.");
  } else {
    riskLevel = "LOW";
    recommendations.push("Gate is operating well within optimal safety bounds.");
  }

  return { riskLevel, recommendations };
}
