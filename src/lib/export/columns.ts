import type { ExportRequest, InfluencerResult } from "../types";

export const EXPORT_HEADERS = [
  "Search timestamp",
  "Industry",
  "Sub-industry",
  "Product or service",
  "Target audience",
  "Campaign goal",
  "Rank",
  "Handle",
  "Display name",
  "Profile URL",
  "Estimated fit score",
  "Topics",
  "Followers",
  "Estimated engagement",
  "Why it fits",
  "Relevant post URLs",
  "Public contact",
  "Data freshness",
] as const;

export type ExportCell = string | number;

export function neutralizeSpreadsheetFormula(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}
function text(value: string | undefined): string {
  return neutralizeSpreadsheetFormula(value ?? "");
}

function influencerRow(
  request: ExportRequest,
  influencer: InfluencerResult,
  timestamp: string,
): ExportCell[] {
  return [
    timestamp,
    text(request.brief.business),
    "",
    text(request.brief.business),
    text(request.brief.audience),
    text(request.brief.goal),
    influencer.rank,
    text(influencer.handle),
    text(influencer.name),
    text(influencer.profileUrl),
    influencer.fitScore,
    text(influencer.topics.join("; ")),
    influencer.followers ?? "",
    influencer.engagementRate ?? "",
    text(influencer.fitReasons.join(" | ")),
    text(influencer.samplePostUrl),
    text(influencer.publicContact),
    "",
  ];
}

export function buildExportRows(
  request: ExportRequest,
  now: Date = new Date(),
): ExportCell[][] {
  const timestamp = now.toISOString();
  return request.results.map((influencer) =>
    influencerRow(request, influencer, timestamp),
  );
}
