import type { CampaignBrief } from "../types";

export function normalizeActorId(actorId: string): string {
  const normalized = actorId.trim().replace("/", "~");
  if (!/^[^/~\s]+~[^/~\s]+$/.test(normalized)) {
    throw new Error("APIFY_ACTOR_ID must use the owner/name or owner~name format.");
  }
  return normalized;
}

export function buildActorInput(brief: CampaignBrief): {
  searchTerms: string[];
  twitterHandles: string[];
  maxItems: number;
  sort: "Top";
  tweetLanguage: "en";
  includeSearchTerms: true;
} {
  const seedHandle = brief.seedHandle?.replace(/^@/, "").trim();
  return {
    searchTerms: [
      `${brief.business} ${brief.audience}`.slice(0, 180),
      `${brief.goal} ${brief.business}`.slice(0, 180),
    ],
    twitterHandles: seedHandle ? [seedHandle] : [],
    maxItems: 60,
    sort: "Top",
    tweetLanguage: "en",
    includeSearchTerms: true,
  };
}

type FetchApifyRecordsOptions = {
  token: string;
  actorId: string;
  brief: CampaignBrief;
  fetchImpl?: typeof fetch;
};

export async function fetchApifyRecords({
  token,
  actorId,
  brief,
  fetchImpl = fetch,
}: FetchApifyRecordsOptions): Promise<unknown[]> {
  const normalizedActorId = normalizeActorId(actorId);
  const response = await fetchImpl(
    `https://api.apify.com/v2/acts/${encodeURIComponent(normalizedActorId)}/run-sync-get-dataset-items?format=json&clean=true`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(buildActorInput(brief)),
    },
  );
  if (!response.ok) throw new Error(`Apify returned HTTP ${response.status}.`);
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("Apify did not return a dataset array.");
  return data;
}
