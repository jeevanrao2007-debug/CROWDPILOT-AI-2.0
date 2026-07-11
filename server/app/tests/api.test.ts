/**
 * CrowdPilot AI - Express API Integration Test Suite
 *
 * Tests the HTTP layer of the backend to verify:
 * - Authorization (401 without valid token)
 * - Input validation (400 on bad requests)
 * - Correct responses from read endpoints
 * - Correct state mutations from authenticated write endpoints
 * - Edge case validations (invalid gate IDs, boundary checks, unknown routes)
 */

import { db } from "../core/db.js";
import express from "express";
import http from "http";
import { stadiumRouter } from "../api/stadiumRouter.js";

let BASE = "http://127.0.0.1:0/api";
let server: http.Server | null = null;
const VALID_TOKEN = process.env.OPERATOR_API_TOKEN || "crowdpilot_judge_token_2026";

export function startApiTestServer(): Promise<number> {
  const app = express();
  app.use(express.json());
  app.use("/api/stadium", stadiumRouter);
  
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      service: "CrowdPilot AI Backend API",
      version: "1.0.0",
      environment: "development"
    });
  });

  return new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const address = server!.address() as any;
      BASE = `http://127.0.0.1:${address.port}/api`;
      resolve(address.port);
    });
  });
}

export function stopApiTestServer(): Promise<void> {
  return new Promise((resolve) => {
    if (server) {
      server.close(() => {
        resolve();
      });
    } else {
      resolve();
    }
  });
}

async function get(path: string): Promise<{ status: number; body: any }> {
  const res = await fetch(`${BASE}${path}`);
  const contentType = res.headers.get("content-type") || "";
  let body: any = null;
  if (contentType.includes("application/json")) {
    body = await res.json();
  } else {
    body = await res.text();
  }
  return { status: res.status, body };
}

async function post(
  path: string,
  body: unknown,
  token?: string
): Promise<{ status: number; body: any }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const contentType = res.headers.get("content-type") || "";
  let resBody: any = null;
  if (contentType.includes("application/json")) {
    resBody = await res.json();
  } else {
    resBody = await res.text();
  }
  return { status: res.status, body: resBody };
}

export async function runApiTests(): Promise<{ passed: number; failed: number }> {
  await startApiTestServer();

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

  try {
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

    // Long token boundary check (> 250 characters)
    const longToken = "a".repeat(260);
    const longTokenUpdate = await post("/stadium/update-gate", { gateId: "Gate A" }, longToken);
    assert(longTokenUpdate.status === 401, "POST /update-gate with excessively long token returns 401");

    // -----------------------------------------------------------------------
    // WRITE ENDPOINTS - INPUT VALIDATION CHECKS
    // -----------------------------------------------------------------------

    // Missing gateId
    const missingGateId = await post("/stadium/update-gate", { currentCrowd: 5000 }, VALID_TOKEN);
    assert(missingGateId.status === 400, "POST /update-gate without gateId returns 400 Bad Request");

    // Out-of-range crowd value (> 50000)
    const outOfRange = await post("/stadium/update-gate", { gateId: "Gate A", currentCrowd: 999999 }, VALID_TOKEN);
    assert(outOfRange.status === 400, "POST /update-gate with crowd > 50000 returns 400 Bad Request");

    // Out-of-range crowd value (< 0)
    const negativeCrowd = await post("/stadium/update-gate", { gateId: "Gate A", currentCrowd: -10 }, VALID_TOKEN);
    assert(negativeCrowd.status === 400, "POST /update-gate with crowd < 0 returns 400 Bad Request");

    // Out-of-range queue minutes (> 240)
    const highQueue = await post("/stadium/update-gate", { gateId: "Gate A", queueTimeMinutes: 300 }, VALID_TOKEN);
    assert(highQueue.status === 400, "POST /update-gate with queue time > 240 returns 400 Bad Request");

    // Out-of-range queue minutes (< 0)
    const negativeQueue = await post("/stadium/update-gate", { gateId: "Gate A", queueTimeMinutes: -5 }, VALID_TOKEN);
    assert(negativeQueue.status === 400, "POST /update-gate with queue time < 0 returns 400 Bad Request");

    // Invalid gate status
    const invalidStatus = await post("/stadium/update-gate", { gateId: "Gate A", status: "BLAH" }, VALID_TOKEN);
    assert(invalidStatus.status === 400, "POST /update-gate with invalid status returns 400 Bad Request");

    // Missing copilot prompt
    const missingPrompt = await post("/stadium/copilot", {});
    assert(missingPrompt.status === 400, "POST /copilot without prompt returns 400 Bad Request");

    // Missing situation for announcement
    const missingAnnouncement = await post("/stadium/generate-announcement", {}, VALID_TOKEN);
    assert(missingAnnouncement.status === 400, "POST /generate-announcement without situation returns 400 Bad Request");

    // Missing fields in reporting incident
    const missingFieldsIncident = await post("/stadium/report-incident", { gateId: "Gate A" }, VALID_TOKEN);
    assert(missingFieldsIncident.status === 400, "POST /report-incident with missing fields returns 400 Bad Request");

    // Invalid incident severity
    const invalidSeverityIncident = await post("/stadium/report-incident", {
      gateId: "Gate A",
      type: "Test Scanner Offline",
      severity: "VERY_CRITICAL",
      description: "Test description"
    }, VALID_TOKEN);
    assert(invalidSeverityIncident.status === 400, "POST /report-incident with invalid severity returns 400 Bad Request");

    // Invalid gate ID lookup on update
    const invalidGateId = await post("/stadium/update-gate", { gateId: "Gate NonExistent", currentCrowd: 1000 }, VALID_TOKEN);
    assert(invalidGateId.status === 404, "POST /update-gate with non-existent gateId returns 404 Not Found");

    // Invalid incident ID on resolution
    const invalidIncidentId = await post("/stadium/resolve-incident", { incidentId: "inc-invalid-123" }, VALID_TOKEN);
    assert(invalidIncidentId.status === 404, "POST /resolve-incident with non-existent incidentId returns 404 Not Found");

    // Unknown HTTP Route (404)
    const unknownRoute = await get("/stadium/unknown-route-path");
    assert(unknownRoute.status === 404, "GET unknown API route returns 404");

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

  } catch (error) {
    console.error("API tests crashed:", error);
    failed++;
  } finally {
    await stopApiTestServer();
  }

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
