import { GateStatus, IncidentSeverity } from "../models/stadium.js";

const MAX_TEXT_LENGTH = 1000;

export function isNonEmptyString(value: unknown, maxLength = MAX_TEXT_LENGTH): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

export function normalizeText(value: string): string {
  return value
    .trim()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

export function isValidGateStatus(value: unknown): value is GateStatus {
  return typeof value === "string" && Object.values(GateStatus).includes(value as GateStatus);
}

export function isValidIncidentSeverity(value: unknown): value is IncidentSeverity {
  return typeof value === "string" && Object.values(IncidentSeverity).includes(value as IncidentSeverity);
}

export function isSafeTelemetryNumber(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}
