import { Request, Response, NextFunction } from "express";
import crypto from "crypto";

/**
 * CrowdPilot AI - Operator Authentication Middleware
 *
 * Validates that write operations carry a valid operator bearer token.
 * In development/hackathon mode, a fallback shared token is accepted.
 * Set OPERATOR_API_TOKEN in the environment to customize.
 */
const FALLBACK_TOKEN = "crowdpilot_judge_token_2026";

/**
 * Safe constant-time token comparison helper using SHA-256 hashes to prevent timing attacks.
 */
function safeCompare(a: string, b: string): boolean {
  const aHash = crypto.createHash("sha256").update(a).digest();
  const bHash = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

export function requireOperatorAuth(req: Request, res: Response, next: NextFunction): void {
  const isProduction = process.env.NODE_ENV === "production";
  const expectedToken = process.env.OPERATOR_API_TOKEN;

  // Enforce production token configuration to avoid using vulnerable fallbacks
  if (isProduction && !expectedToken) {
    console.error("FATAL SECURITY WARNING: OPERATOR_API_TOKEN is not defined in production. Rejecting all write requests.");
    res.status(500).json({
      success: false,
      error: "Server configuration error: Operator token is missing."
    });
    return;
  }

  const activeToken = expectedToken || FALLBACK_TOKEN;
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ") || authHeader.length > 250) {
    res.status(401).json({
      success: false,
      error: "Unauthorized: A valid operator bearer token is required for this operation."
    });
    return;
  }

  const providedToken = authHeader.slice(7); // Strip "Bearer " prefix

  if (!safeCompare(providedToken, activeToken)) {
    res.status(401).json({
      success: false,
      error: "Unauthorized: The provided operator token is invalid."
    });
    return;
  }

  next();
}
export default requireOperatorAuth;
