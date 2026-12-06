import type { ResearchResponse } from "../types";
import { fetchApifyRecords } from "./apify";
import {
  createFallbackResults,
  normalizeActorRecords,
  rankCandidates,
  validateCampaignBrief,
} from "./core";

type ResearchEnvironment = Partial<
  Pick<NodeJS.ProcessEnv, "APIFY_TOKEN" | "APIFY_ACTOR_ID">
>;

export class CampaignBriefError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join("; "));
    this.name = "CampaignBriefError";
  }
}

function fallbackResponse(
  brief: ResearchResponse["brief"],
  warning: string,
  now: Date,
): ResearchResponse {
  return {
    brief,
    sourceMode: "fallback",
    results: createFallbackResults(brief, 30),
    generatedAt: now.toISOString(),
    warning,
  };
}

export function executeDemoResearch(
  input: unknown,
  now: Date = new Date(),
): ResearchResponse {
  const validation = validateCampaignBrief(input);
  if (!validation.ok) throw new CampaignBriefError(validation.issues);
  return fallbackResponse(
    validation.value,
    "Demo mode: showing all 30 deterministic profiles for product evaluation.",
    now,
  );
}

export async function executeResearch(
  input: unknown,
  environment: ResearchEnvironment,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<ResearchResponse> {
  const validation = validateCampaignBrief(input);
  if (!validation.ok) throw new CampaignBriefError(validation.issues);
  const brief = validation.value;
  const token = environment.APIFY_TOKEN?.trim();
  const actorId = environment.APIFY_ACTOR_ID?.trim();

  if (!token || !actorId) {
    return fallbackResponse(
      brief,
      "Live X research is not configured. Showing clearly labeled deterministic demo profiles.",
      now,
    );
  }

  try {
    const records = await fetchApifyRecords({
      token,
      actorId,
      brief,
      fetchImpl,
    });
    const results = rankCandidates(normalizeActorRecords(records), brief, 30);
    if (results.length === 0) {
      return fallbackResponse(
        brief,
        "Live X research returned no usable public profiles. Showing deterministic demo profiles instead.",
        now,
      );
    }
    return {
      brief,
      sourceMode: "apify-live",
      results,
      generatedAt: now.toISOString(),
    };
  } catch (error) {
    const reason = error instanceof Error ? ` ${error.message}` : "";
    return fallbackResponse(
      brief,
      `Live X research failed.${reason} Showing deterministic demo profiles instead.`,
      now,
    );
  }
}
