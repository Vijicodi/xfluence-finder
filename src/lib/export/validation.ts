import type { ExportRequest, InfluencerResult } from "../types";

export type ExportValidationResult =
  | { ok: true; data: ExportRequest }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function isStringArray(value: unknown, requireItem = false): value is string[] {
  return (
    Array.isArray(value) &&
    (!requireItem || value.length > 0) &&
    value.every(isNonEmptyString)
  );
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isOptionalNonNegativeNumber(
  value: unknown,
): value is number | undefined {
  return value === undefined || (isFiniteNumber(value) && value >= 0);
}

function isInfluencer(value: unknown): value is InfluencerResult {
  if (!isRecord(value)) {
    return false;
  }

  return (
    Number.isInteger(value.rank) &&
    isFiniteNumber(value.rank) &&
    value.rank >= 1 &&
    isNonEmptyString(value.handle) &&
    isNonEmptyString(value.name) &&
    typeof value.bio === "string" &&
    isNonEmptyString(value.profileUrl) &&
    isOptionalNonNegativeNumber(value.followers) &&
    isOptionalNonNegativeNumber(value.engagementRate) &&
    isFiniteNumber(value.fitScore) &&
    value.fitScore >= 0 &&
    value.fitScore <= 100 &&
    isStringArray(value.fitReasons, true) &&
    isStringArray(value.topics) &&
    isOptionalString(value.samplePost) &&
    isOptionalString(value.samplePostUrl) &&
    isOptionalString(value.publicContact)
  );
}

export function validateExportRequest(value: unknown): ExportValidationResult {
  if (!isRecord(value) || !isRecord(value.brief)) {
    return { ok: false, error: "Export request must include a campaign brief." };
  }

  const brief = value.brief;
  if (
    !isNonEmptyString(brief.business) ||
    !isNonEmptyString(brief.audience) ||
    !isNonEmptyString(brief.goal) ||
    !isOptionalString(brief.seedHandle)
  ) {
    return {
      ok: false,
      error: "Campaign brief must include business, audience, and goal text.",
    };
  }

  if (value.sourceMode !== "apify-live" && value.sourceMode !== "fallback") {
    return { ok: false, error: "Export request has an invalid source mode." };
  }

  if (!Array.isArray(value.results) || value.results.length === 0) {
    return { ok: false, error: "Select at least one influencer to export." };
  }

  if (value.results.length > 30) {
    return { ok: false, error: "A maximum of 30 influencers can be exported." };
  }

  if (!value.results.every(isInfluencer)) {
    return { ok: false, error: "One or more selected influencers are invalid." };
  }

  return { ok: true, data: value as ExportRequest };
}
