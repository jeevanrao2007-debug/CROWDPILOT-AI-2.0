/**
 * CrowdPilot AI - Express API Integration Test Suite
 *
 * Tests the HTTP layer of the backend to verify:
 * - Authorization (401 without valid token)
 * - Input validation (400 on bad requests)
 * - Correct responses from read endpoints
 * - Correct state mutations from authenticated write endpoints
 */

import { db } from "../core/db.js";

const BASE = "http://127.0.0.1:3000/api";
const VALID_TOKEN = process.env.OPERATOR_API_TOKEN || "crowdpilot_judge_token_2026";

async function get(path: string): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${BASE}${path}`);
  return { status: res.status, body: await res.json() as Record<string, unknown> };
}

async function post(
  path: string,
  body: unknown,
  token?: string
): Promise<{ status: number; body: Record<string, unknown> }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() as Record<string, unknown> };
}

export async function runApiTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  const assert = (condition: boolean, message: string) => {
    if (condition) {
      console.log(`[PASS] [API] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] [API] ${message}`);
      failed++;
    }
  };

  // Reset state before tests
  db.reset();

  // -----------------------------------------------------------------------
  // READ ENDPOINTS (No auth required)
  // -----------------------------------------------------------------------

  const health = await get("/health");
  assert(health.status === 200, "GET /health returns 200");
  assert(health.body.status === "healthy", "GET /health returns status: healthy");

  const state = await get("/stadium/state");
  assert(state.status === 200, "GET /stadium/state returns 200");
  assert((state.body as { success: boolean }).success === true, "GET /stadium/state returns success: true");

  const gates = await get("/stadium/gates");
  assert(gates.status === 200, "GET /stadium/gates returns 200");
  const gatesData = (gates.body as { data: unknown[] }).data;
  assert(Array.isArray(gatesData) && gatesData.length === 6, "GET /stadium/gates returns all 6 seeded gates");

  // -----------------------------------------------------------------------
  // WRITE ENDPOINTS - AUTHORIZATION CHECKS
  // -----------------------------------------------------------------------

  // No token: expect 401
  const noTokenUpdate = await post("/stadium/update-gate", { gateId: "Gate A", currentCrowd: 5000 });
  assert(noTokenUpdate.status === 401, "POST /update-gate without token returns 401 Unauthorized");

  const noTokenIncident = await post("/stadium/report-incident", {
    gateId: "Gate A",
    type: "Test",
    severity: "LOW",
    description: "Test incident"
  });
  assert(noTokenIncident.status === 401, "POST /report-incident without token returns 401 Unauthorized");

  const noTokenReset = await post("/stadium/reset", {});
  assert(noTokenReset.status === 401, "POST /reset without token returns 401 Unauthorized");

  // Wrong token: expect 401
  const badTokenUpdate = await post("/stadium/update-gate", { gateId: "Gate A" }, "invalid_token_xyz");
  assert(badTokenUpdate.status === 401, "POST /update-gate with invalid token returns 401");

  // -----------------------------------------------------------------------
  // WRITE ENDPOINTS - INPUT VALIDATION CHECKS
  // -----------------------------------------------------------------------

  // Missing gateId
  const missingGateId = await post("/stadium/update-gate", { currentCrowd: 5000 }, VALID_TOKEN);
  assert(missingGateId.status === 400, "POST /update-gate without gateId returns 400 Bad Request");

  // Out-of-range crowd value
  const outOfRange = await post("/stadium/update-gate", { gateId: "Gate A", currentCrowd: 999999 }, VALID_TOKEN);
  assert(outOfRange.status === 400, "POST /update-gate with crowd > 50000 returns 400 Bad Request");

  // Invalid gate status
  const invalidStatus = await post("/stadium/update-gate", { gateId: "Gate A", status: "BLAH" }, VALID_TOKEN);
  assert(invalidStatus.status === 400, "POST /update-gate with invalid status returns 400 Bad Request");

  // Missing copilot prompt
  const missingPrompt = await post("/stadium/copilot", {});
  assert(missingPrompt.status === 400, "POST /copilot without prompt returns 400 Bad Request");

  // Missing situation for announcement
  const missingAnnouncement = await post("/stadium/generate-announcement", {}, VALID_TOKEN);
  assert(missingAnnouncement.status === 400, "POST /generate-announcement without situation returns 400 Bad Request");

  // -----------------------------------------------------------------------
  // WRITE ENDPOINTS - AUTHENTICATED SUCCESS CASES
  // -----------------------------------------------------------------------

  const updateResult = await post("/stadium/update-gate",
    { gateId: "Gate B", currentCrowd: 3000, queueTimeMinutes: 10 },
    VALID_TOKEN
  );
  assert(updateResult.status === 200, "POST /update-gate with valid token and data returns 200");
  const updatedGate = (updateResult.body as { data: { currentCrowd: number } }).data;
  assert(updatedGate?.currentCrowd === 3000, "POST /update-gate correctly updates Gate B crowd count");

  const reportResult = await post("/stadium/report-incident",
    { gateId: "Gate C", type: "API Integration Test", severity: "LOW", description: "Automated test incident for API validation suite." },
    VALID_TOKEN
  );
  assert(reportResult.status === 200, "POST /report-incident with valid token and data returns 200");
  const incident = (reportResult.body as { data: { id: string; status: string } }).data;
  assert(incident?.status === "ACTIVE", "POST /report-incident creates incident in ACTIVE status");

  // Resolve the test incident
  const resolveResult = await post("/stadium/resolve-incident", { incidentId: incident.id }, VALID_TOKEN);
  assert(resolveResult.status === 200, "POST /resolve-incident with valid token returns 200");
  const resolved = (resolveResult.body as { data: { status: string } }).data;
  assert(resolved?.status === "RESOLVED", "POST /resolve-incident sets incident status to RESOLVED");

  // Reset
  const resetResult = await post("/stadium/reset", {}, VALID_TOKEN);
  assert(resetResult.status === 200, "POST /reset with valid token returns 200");

  return { passed, failed };
}

// Automatically trigger tests if run as main node script
if (process.argv[1] && process.argv[1].endsWith("api.test.ts")) {
  runApiTests()
    .then(({ failed }) => {
      if (failed > 0) process.exitCode = 1;
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
export default runApiTests;
