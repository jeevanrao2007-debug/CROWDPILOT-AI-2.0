import { Router, Request, Response, NextFunction } from "express";
import { db } from "../core/db.js";
import { stadiumService } from "../services/stadiumService.js";
import { GateStatus } from "../models/stadium.js";
import {
  isNonEmptyString,
  isSafeTelemetryNumber,
  isValidGateStatus,
  isValidIncidentSeverity,
  normalizeText,
} from "./validators.js";
import { runAllTests } from "../tests/stadium.test.js";
import { requireOperatorAuth } from "./authMiddleware.js";

const router = Router();

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
};

router.get("/state", asyncHandler(async (_req: Request, res: Response) => {
  res.json({ success: true, data: db.getState() });
}));

router.get("/gates", asyncHandler(async (_req: Request, res: Response) => {
  res.json({ success: true, data: db.getGates() });
}));

router.post("/analyze-gate", asyncHandler(async (req: Request, res: Response) => {
  const { gateId } = req.body;
  if (!isNonEmptyString(gateId, 80)) {
    res.status(400).json({ success: false, error: "Required field 'gateId' is missing or invalid." });
    return;
  }

  const analysis = await stadiumService.analyzeGateCrowd(normalizeText(gateId));
  res.json({ success: true, data: analysis });
}));

router.post("/navigate", asyncHandler(async (req: Request, res: Response) => {
  const { source, destination } = req.body;
  if (!isNonEmptyString(source, 120) || !isNonEmptyString(destination, 120)) {
    res.status(400).json({ success: false, error: "Fields 'source' and 'destination' are required." });
    return;
  }

  const result = await stadiumService.findSmartRoute(normalizeText(source), normalizeText(destination));
  res.json({ success: true, data: result });
}));

router.post("/copilot", asyncHandler(async (req: Request, res: Response) => {
  const { prompt } = req.body;
  if (!isNonEmptyString(prompt)) {
    res.status(400).json({ success: false, error: "Field 'prompt' is required and must be under 1000 characters." });
    return;
  }

  const result = await stadiumService.copilotChat(normalizeText(prompt));
  res.json({ success: true, data: result });
}));

router.post("/generate-announcement", requireOperatorAuth, asyncHandler(async (req: Request, res: Response) => {
  const { situation } = req.body;
  if (!isNonEmptyString(situation)) {
    res.status(400).json({ success: false, error: "Field 'situation' is required and must be under 1000 characters." });
    return;
  }

  const announcement = await stadiumService.generatePAAnnouncement(normalizeText(situation));
  res.json({ success: true, data: announcement });
}));

router.post("/update-gate", requireOperatorAuth, asyncHandler(async (req: Request, res: Response) => {
  const { gateId, currentCrowd, queueTimeMinutes, status } = req.body;
  if (!isNonEmptyString(gateId, 80)) {
    res.status(400).json({ success: false, error: "Field 'gateId' is required." });
    return;
  }

  if (currentCrowd !== undefined && !isSafeTelemetryNumber(currentCrowd, 0, 50000)) {
    res.status(400).json({ success: false, error: "Field 'currentCrowd' must be a finite number from 0 to 50000." });
    return;
  }
  if (queueTimeMinutes !== undefined && !isSafeTelemetryNumber(queueTimeMinutes, 0, 240)) {
    res.status(400).json({ success: false, error: "Field 'queueTimeMinutes' must be a finite number from 0 to 240." });
    return;
  }
  if (status !== undefined && !isValidGateStatus(status)) {
    res.status(400).json({ success: false, error: "Field 'status' must be OPEN, CLOSED, or RESTRICTED." });
    return;
  }

  const updates: Partial<Omit<import("../models/stadium.js").Gate, "id">> = {};
  if (currentCrowd !== undefined) updates.currentCrowd = currentCrowd;
  if (queueTimeMinutes !== undefined) updates.queueTimeMinutes = queueTimeMinutes;
  if (status !== undefined) updates.status = status as GateStatus;

  try {
    const updatedGate = db.updateGate(normalizeText(gateId), updates);
    res.json({ success: true, data: updatedGate });
  } catch (err: unknown) {
    res.status(404).json({ success: false, error: err instanceof Error ? err.message : "Gate not found." });
  }
}));

router.post("/report-incident", requireOperatorAuth, asyncHandler(async (req: Request, res: Response) => {
  const { gateId, type, severity, description } = req.body;
  if (!isNonEmptyString(gateId, 80) || !isNonEmptyString(type, 120) || !isNonEmptyString(description)) {
    res.status(400).json({ success: false, error: "All fields 'gateId', 'type', 'severity', and 'description' are required." });
    return;
  }

  if (!isValidIncidentSeverity(severity)) {
    res.status(400).json({ success: false, error: "Severity must be LOW, MEDIUM, HIGH, or CRITICAL." });
    return;
  }

  try {
    const incident = db.reportIncident(normalizeText(gateId), normalizeText(type), severity, normalizeText(description));
    res.json({ success: true, data: incident });
  } catch (err: unknown) {
    res.status(404).json({ success: false, error: err instanceof Error ? err.message : "Gate not found." });
  }
}));

router.post("/resolve-incident", requireOperatorAuth, asyncHandler(async (req: Request, res: Response) => {
  const { incidentId } = req.body;
  if (!isNonEmptyString(incidentId, 80)) {
    res.status(400).json({ success: false, error: "Field 'incidentId' is required." });
    return;
  }

  try {
    const resolved = db.resolveIncident(normalizeText(incidentId));
    res.json({ success: true, data: resolved });
  } catch (err: unknown) {
    res.status(404).json({ success: false, error: err instanceof Error ? err.message : "Incident not found." });
  }
}));

router.post("/reset", requireOperatorAuth, asyncHandler(async (_req: Request, res: Response) => {
  db.reset();
  res.json({ success: true, message: "Stadium database has been successfully reset to baseline seeds." });
}));

router.post("/run-tests", asyncHandler(async (_req: Request, res: Response) => {
  if (process.env.NODE_ENV === "production") {
    res.status(404).json({ success: false, error: "Diagnostics endpoint is disabled in production." });
    return;
  }

  const results = await runAllTests();
  res.json({ success: true, data: results });
}));

export const stadiumRouter = router;
export default stadiumRouter;
