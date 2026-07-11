import { db } from "../core/db.js";
import { StadiumService } from "../services/stadiumService.js";
import { GateStatus, IncidentSeverity, IncidentStatus, Route, Gate } from "../models/stadium.js";
import {
  calculateGateDensity,
  calculateRouteScore,
  calculateRouteEta,
  calculateFallbackRisk,
} from "../services/calculator.js";
import {
  normalizeText,
  isNonEmptyString,
  isValidGateStatus,
  isValidIncidentSeverity,
  isSafeTelemetryNumber,
} from "../api/validators.js";
import { OperationsCache } from "../services/cacheService.js";
import { runApiTests } from "./api.test.js";
import { runFrontendTests } from "./frontend.test.js";

/**
 * CrowdPilot AI - Automated Test Suite & Architecture Verification
 * Asserts correctness of mathematical congestion calculations, smart route scoring,
 * incident lifecycle triggers, and fallback operational risk assessments.
 */
export async function runAllTests() {
  const originalApiKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "MOCK_KEY";

  console.log("====================================================");
  console.log("CrowdPilot AI - Running Automated Test Suite");
  console.log("====================================================");

  let passed = 0;
  let failed = 0;

  const assert = (condition: boolean, message: string) => {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  };

  try {
    const service = new StadiumService();

    // ----------------------------------------------------
    // TEST SECTION A: CORE DB SEEDING & INTIALIZATION
    // ----------------------------------------------------
    db.reset();
    const gates = db.getGates();
    assert(gates.length === 6, "Database should pre-seed exactly 6 perimeter gates.");
    
    const gateA = db.getGate("Gate A");
    assert(gateA !== undefined && gateA.capacity === 20000, "Gate A should be pre-seeded with 20,000 capacity.");
    if (!gateA) throw new Error("Gate A not found in test");

    // ----------------------------------------------------
    // TEST SECTION B: CROWD DENSITY & MATHEMATICAL CALCULATIONS
    // ----------------------------------------------------
    const densityA = calculateGateDensity(gateA.currentCrowd, gateA.capacity);
    const expectedDensity = Math.round((gateA.currentCrowd / gateA.capacity) * 100);
    assert(densityA === expectedDensity, "calculateGateDensity should correctly divide crowd over capacity.");

    // Edge Case: 0 capacity (division by zero prevention)
    const zeroCapacityDensity = calculateGateDensity(500, 0);
    assert(zeroCapacityDensity === 0, "calculateGateDensity should safely return 0 when capacity is zero.");

    // ----------------------------------------------------
    // TEST SECTION C: STATIC FALLBACK RISK ASSESSMENTS
    // ----------------------------------------------------
    // Sub-case 1: LOW RISK (nominal conditions)
    const lowRiskGate: Gate = {
      id: "Gate T1", name: "Test Gate 1", capacity: 10000, currentCrowd: 2000,
      queueTimeMinutes: 5, status: GateStatus.OPEN, location: { x: 0, y: 0 }
    };
    const lowRisk = calculateFallbackRisk(lowRiskGate, [], 20);
    assert(lowRisk.riskLevel === "LOW", "Fallback risk should evaluate to LOW under 60% density & low wait times.");

    // Sub-case 2: MEDIUM RISK
    const medRiskGate = { ...lowRiskGate, currentCrowd: 6500, queueTimeMinutes: 18 };
    const medRisk = calculateFallbackRisk(medRiskGate, [], 65);
    assert(medRisk.riskLevel === "MEDIUM", "Fallback risk should evaluate to MEDIUM when wait times exceed 15 mins.");

    // Sub-case 3: HIGH RISK
    const highRiskGate = { ...lowRiskGate, currentCrowd: 8200, queueTimeMinutes: 32 };
    const highRisk = calculateFallbackRisk(highRiskGate, [], 82);
    assert(highRisk.riskLevel === "HIGH", "Fallback risk should evaluate to HIGH when wait times exceed 30 mins.");

    // Sub-case 4: CRITICAL RISK (Closed Status)
    const closedGate = { ...lowRiskGate, status: GateStatus.CLOSED };
    const criticalClosed = calculateFallbackRisk(closedGate, [], 20);
    assert(criticalClosed.riskLevel === "CRITICAL", "Fallback risk should be CRITICAL immediately if gate is CLOSED.");

    // ----------------------------------------------------
    // TEST SECTION D: ROUTE SCORE & ETA CALCULATIONS
    // ----------------------------------------------------
    const testRoute: Route = {
      id: "test-route",
      source: "Transit A",
      destination: "Concourse B",
      path: ["Transit A", "Gate T1", "Concourse B"],
      blockedGates: ["Gate T1"],
      baseDistanceMeters: 400
    };

    // Ideal score (zero crowd, open gate, no incidents)
    const idealGates: Gate[] = [{ ...lowRiskGate, currentCrowd: 0, queueTimeMinutes: 0 }];
    const idealScore = calculateRouteScore(testRoute, idealGates, []);
    assert(idealScore === 400, "Route scoring should equal base distance under ideal free-flow conditions.");

    // Bottleneck score (95% crowd, 45m wait)
    const bottleneckGates: Gate[] = [{ ...lowRiskGate, currentCrowd: 9500, queueTimeMinutes: 45 }];
    const bottleneckScore = calculateRouteScore(testRoute, bottleneckGates, []);
    // Base (400) + Density penalty (1200) + Queue penalty (45 * 25 = 1125) = 2725
    assert(bottleneckScore === 2725, `Route score should properly add penalties. Got: ${bottleneckScore}, Expected: 2725.`);

    // Dynamic Route ETA
    const calculatedEta = calculateRouteEta(testRoute, bottleneckGates);
    // Walk speed 1.2 m/s -> 400m / 1.2 = 333.3 seconds = 5.55 minutes. Wait delay is 45 mins. Total ETA rounded: 6 + 45 = 51 mins.
    assert(calculatedEta === 51, `Route ETA calculation should combine physical transit time with max gate delays. Got: ${calculatedEta}, Expected: 51.`);

    // ----------------------------------------------------
    // TEST SECTION E: INCIDENT LIFECYCLE & AUTOMATIC STATE TRANSITIONS
    // ----------------------------------------------------
    db.reset();
    const targetGate = "Gate B";
    assert(db.getGate(targetGate)?.status === GateStatus.OPEN, "Gate B should start in OPEN status.");

    // Report critical incident
    const incident = db.reportIncident(
      targetGate,
      "Structural Scanner Power Failure",
      IncidentSeverity.CRITICAL,
      "Power lines cut near main VIP concourse turnstiles."
    );
    assert(incident.status === IncidentStatus.ACTIVE, "Reported incident should register in ACTIVE status.");
    assert(db.getGate(targetGate)?.status === GateStatus.RESTRICTED, "Gate B status should automatically transition to RESTRICTED when high/critical incident occurs.");

    // Resolve incident
    db.resolveIncident(incident.id);
    assert(db.getGate(targetGate)?.status === GateStatus.OPEN, "Gate B status should transition back to OPEN after incident resolution.");

    // ----------------------------------------------------
    // TEST SECTION F: DYNAMIC ROUTING EVASION (INTEGRATION)
    // ----------------------------------------------------
    db.reset();
    
    // Clear Gate A to simulate nominal/uncongested flow conditions where Route 1 is the best choice
    db.updateGate("Gate A", { currentCrowd: 2000, queueTimeMinutes: 5 });
    
    // Resolve any pre-seeded active incidents on Gate A so it is fully nominal
    db.resolveIncident("inc-102");
    
    // Under normal flows, Route 1 (Gate A) is chosen as it is shorter (450m vs 850m)
    const originalRouting = await service.findSmartRoute("North Metro Station", "Main Concourse (North)");
    console.log("Nominal Routing Result:", {
      recommended: originalRouting.recommendedRoute.id,
      recommendedSource: originalRouting.recommendedRoute.source,
      recommendedScore: originalRouting.recommendedRoute.baseDistanceMeters,
      alternatives: originalRouting.alternatives.map(a => ({ id: a.route.id, source: a.route.source, score: a.score }))
    });
    assert(originalRouting.recommendedRoute.id === "route-1", "Under normal flows, Route 1 (Gate A) should be chosen as it is shorter (450m vs 850m).");

    // Block Gate A by flooding it with crowd (crowd = 19,500, queue = 55 mins) and launching a critical incident
    db.updateGate("Gate A", { currentCrowd: 19500, queueTimeMinutes: 55 });
    db.reportIncident("Gate A", "Transit Bunching Bottleneck", IncidentSeverity.CRITICAL, "Severe supporter blockages.");

    // Recalculate route - should now choose Route 2 (Gate B alternative) even though it is longer physically (850m)
    const dynamicRouting = await service.findSmartRoute("North Metro Station", "Main Concourse (North)");
    assert(dynamicRouting.recommendedRoute.id === "route-2", "Routing algorithm should dynamically detour to longer Route 2 to avoid Gate A bottlenecks.");

    // ----------------------------------------------------
    // TEST SECTION G: VALIDATORS & INPUT SANITIZATION
    // ----------------------------------------------------
    // Test normalizeText XSS escaping
    const rawXssInput = "<script>alert('xss')</script> & safe text";
    const escapedOutput = normalizeText(rawXssInput);
    assert(escapedOutput.includes("&lt;script&gt;"), "normalizeText should escape < and > tag boundaries");
    assert(escapedOutput.includes("&amp;"), "normalizeText should escape &");
    assert(!escapedOutput.includes("<script>"), "normalizeText should neutralize raw script tags");

    // Test isNonEmptyString length constraints
    assert(isNonEmptyString("valid", 10) === true, "isNonEmptyString should accept string under max length");
    assert(isNonEmptyString("", 10) === false, "isNonEmptyString should reject empty strings");
    assert(isNonEmptyString("too_long_string", 5) === false, "isNonEmptyString should reject strings exceeding max length");
    assert(isNonEmptyString(undefined, 10) === false, "isNonEmptyString should reject undefined values");

    // Test status & severity validators
    assert(isValidGateStatus("OPEN") === true, "isValidGateStatus should accept valid OPEN status");
    assert(isValidGateStatus("INVALID") === false, "isValidGateStatus should reject invalid status");
    assert(isValidIncidentSeverity("HIGH") === true, "isValidIncidentSeverity should accept valid HIGH severity");
    assert(isValidIncidentSeverity("LOWEST") === false, "isValidIncidentSeverity should reject invalid severity");

    // Test isSafeTelemetryNumber boundaries
    assert(isSafeTelemetryNumber(50, 0, 100) === true, "isSafeTelemetryNumber should accept number in range");
    assert(isSafeTelemetryNumber(-10, 0, 100) === false, "isSafeTelemetryNumber should reject negative numbers");
    assert(isSafeTelemetryNumber(150, 0, 100) === false, "isSafeTelemetryNumber should reject numbers above max limit");

    // ----------------------------------------------------
    // TEST SECTION H: OPERATIONS CACHE (TTL & SWEEP)
    // ----------------------------------------------------
    const cache = new OperationsCache<string>(50); // 50ms TTL cache
    cache.set("key-1", "value-1");
    assert(cache.get("key-1") === "value-1", "OperationsCache should immediately retrieve cached values");
    
    // Wait for TTL expiration to test eviction
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert(cache.get("key-1") === null, "OperationsCache should evict items after TTL expires");
    
    // Test cache sweep
    cache.set("key-2", "value-2");
    assert(cache.size() === 1, "OperationsCache should track active size");
    await new Promise((resolve) => setTimeout(resolve, 60));
    cache.sweep();
    assert(cache.size() === 0, "OperationsCache sweep should clean all expired items from internal map");

    // ----------------------------------------------------
    // TEST SECTION I: INTEGRATED FRONTEND & API TEST SUITES
    // ----------------------------------------------------
    const uiResults = await runFrontendTests();
    passed += uiResults.passed;
    failed += uiResults.failed;

    const apiResults = await runApiTests();
    passed += apiResults.passed;
    failed += apiResults.failed;

    console.log("====================================================");
    console.log(`Test Suite Results: ${passed} Passed, ${failed} Failed`);
    console.log("====================================================");
  } catch (error) {
    console.error("Test Suite crashed with unhandled exception:", error);
    failed++;
  }

  process.env.GEMINI_API_KEY = originalApiKey;
  return { passed, failed };
}

// Automatically trigger tests if run as main node script
if (process.argv[1] && process.argv[1].endsWith("stadium.test.ts")) {
  runAllTests()
    .then(({ failed }) => {
      if (failed > 0) process.exitCode = 1;
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
export default runAllTests;



