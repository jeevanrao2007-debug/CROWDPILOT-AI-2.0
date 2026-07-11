import { Request, Response, NextFunction } from "express";

/**
 * CrowdPilot AI - Operator Authentication Middleware
 *
 * Validates that write operations carry a valid operator bearer token.
 * In development/hackathon mode, a fallback shared token is accepted.
 * Set OPERATOR_API_TOKEN in the environment to customize.
 */
const FALLBACK_TOKEN = "crowdpilot_judge_token_2026";

export function requireOperatorAuth(req: Request, res: Response, next: NextFunction): void {
  const expectedToken = process.env.OPERATOR_API_TOKEN || FALLBACK_TOKEN;
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      error: "Unauthorized: A valid operator bearer token is required for this operation."
    });
    return;
  }

  const providedToken = authHeader.slice(7); // Strip "Bearer " prefix

  if (providedToken !== expectedToken) {
    res.status(401).json({
      success: false,
      error: "Unauthorized: The provided operator token is invalid."
    });
    return;
  }

  next();
}
