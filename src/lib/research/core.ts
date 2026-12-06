import type { CampaignBrief, InfluencerResult } from "../types";

export type CampaignBriefValidation =
  | { ok: true; value: CampaignBrief }
  | { ok: false; issues: string[] };

export type ResearchCandidate = {
  handle: string;
  name: string;
  bio: string;
  profileUrl: string;
  followers?: number;
  engagementRate?: number;
  searchableText: string;
  topics: string[];
  samplePost?: string;
  samplePostUrl?: string;
  publicContact?: string;
};

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function text(...values: unknown[]): string | undefined {
  const value = values.find(
    (candidate) => typeof candidate === "string" && candidate.trim().length > 0,
  );
  return typeof value === "string" ? value.trim() : undefined;
}

function numberValue(...values: unknown[]): number | undefined {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
    if (typeof value === "string") {
      const parsed = Number(value.replaceAll(",", "").replace("%", ""));
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
  }
  return undefined;
}

function normalizeHandle(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const normalized = value
    .trim()
    .replace(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0]
    ?.toLowerCase();
  return normalized && /^[a-z0-9_]{1,30}$/.test(normalized)
    ? normalized
    : undefined;
}

function requiredText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function validateCampaignBrief(input: unknown): CampaignBriefValidation {
  const source = record(input) ?? {};
  const business = requiredText(source.business);
  const audience = requiredText(source.audience);
  const goal = requiredText(source.goal);
  const issues: string[] = [];
  if (!business) issues.push("business is required");
  if (!audience) issues.push("audience is required");
  if (!goal) issues.push("goal is required");
  if (issues.length > 0) return { ok: false, issues };

  const seedHandle = normalizeHandle(text(source.seedHandle));
  return {
    ok: true,
    value: {
      business: business!,
      audience: audience!,
      goal: goal!,
      ...(seedHandle ? { seedHandle: `@${seedHandle}` } : {}),
    },
  };
}

function candidateFromActorRecord(value: unknown): ResearchCandidate | undefined {
  const source = record(value);
  if (!source) return undefined;
  const author = record(source.author) ?? record(source.user) ?? {};
  const handle = normalizeHandle(
    text(
      author.userName,
      author.username,
      author.screenName,
      source.username,
      source.userName,
      source.handle,
    ),
  );
  if (!handle) return undefined;

  const name = text(
    author.name,
    author.displayName,
    source.displayName,
    source.name,
  ) ?? `@${handle}`;
  const bio = text(
    author.description,
    author.bio,
    source.description,
    source.bio,
  ) ?? "Public X profile";
  const samplePost = text(source.text, source.fullText, source.latestTweet);
  const samplePostUrl = text(source.url, source.tweetUrl, source.latestTweetUrl);
  const followers = numberValue(
    author.followers,
    author.followersCount,
    source.followers,
    source.followersCount,
  );
  const engagementRate = numberValue(source.engagementRate, author.engagementRate);
  const publicContact = text(author.email, source.email, source.publicContact);

  return {
    handle,
    name,
    bio,
    profileUrl: `https://x.com/${handle}`,
    followers,
    engagementRate,
    searchableText: [name, bio, samplePost].filter(Boolean).join(" "),
    topics: [],
    samplePost,
    samplePostUrl,
    publicContact,
  };
}

export function normalizeActorRecords(records: unknown[]): ResearchCandidate[] {
  const candidates = new Map<string, ResearchCandidate>();
  for (const value of records) {
    const candidate = candidateFromActorRecord(value);
    if (!candidate) continue;
    const existing = candidates.get(candidate.handle);
    if (!existing) {
      candidates.set(candidate.handle, candidate);
      continue;
    }
    candidates.set(candidate.handle, {
      ...existing,
      name: candidate.name !== `@${candidate.handle}` ? candidate.name : existing.name,
      bio: candidate.bio !== "Public X profile" ? candidate.bio : existing.bio,
      followers: Math.max(existing.followers ?? 0, candidate.followers ?? 0) || undefined,
      engagementRate: candidate.engagementRate ?? existing.engagementRate,
      searchableText: `${existing.searchableText} ${candidate.searchableText}`.trim(),
      samplePost: existing.samplePost ?? candidate.samplePost,
      samplePostUrl: existing.samplePostUrl ?? candidate.samplePostUrl,
      publicContact: existing.publicContact ?? candidate.publicContact,
    });
  }
  return [...candidates.values()];
}

const STOP_WORDS = new Set([
  "a", "an", "and", "for", "in", "of", "on", "or", "the", "to", "with",
  "build", "product", "speaking",
]);

function keywords(value: string): string[] {
  const words = value
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];
  return [...new Set(words.filter((word) => word.length > 2 && !STOP_WORDS.has(word)))];
}

function matchTerms(haystack: string, terms: string[]): string[] {
  return terms.filter((term) => haystack.includes(term));
}

function weightedScore(matches: number, total: number, weight: number): number {
  return total === 0 ? 0 : Math.round((matches / total) * weight);
}

export function rankCandidates(
  candidates: ResearchCandidate[],
  brief: CampaignBrief,
  limit = 30,
): InfluencerResult[] {
  const industryTerms = keywords(brief.business);
  const audienceTerms = keywords(brief.audience);
  const goalTerms = keywords(brief.goal);
  const seedTerms = keywords(brief.seedHandle?.replace(/^@/, "") ?? "");
  const industryWeight = seedTerms.length > 0 ? 45 : 55;
  return candidates
    .map((candidate) => {
      const haystack = candidate.searchableText.toLowerCase();
      const industryMatches = matchTerms(haystack, industryTerms);
      const audienceMatches = matchTerms(haystack, audienceTerms);
      const goalMatches = matchTerms(haystack, goalTerms);
      const seedMatches = matchTerms(haystack, seedTerms);
      const scoreBreakdown = {
        industryRelevance: weightedScore(
          industryMatches.length,
          industryTerms.length,
          industryWeight,
        ),
        audienceFit: weightedScore(audienceMatches.length, audienceTerms.length, 25),
        activityEngagement: candidate.samplePost
          ? Math.max(8, weightedScore(goalMatches.length, goalTerms.length, 20))
          : 0,
        seedSimilarity: weightedScore(seedMatches.length, seedTerms.length, 10),
      };
      const fitScore = Object.values(scoreBreakdown).reduce((sum, score) => sum + score, 0);
      const matches = [...new Set([...industryMatches, ...audienceMatches, ...goalMatches])];
      const topics = matches
        .slice(0, 5)
        .map((term) => term.replace(/^./, (char) => char.toUpperCase()));
      const fitReasons = [
        industryMatches.length > 0
          ? `Industry/product relevance: matches ${industryMatches.slice(0, 3).join(", ")}.`
          : "Industry/product relevance: limited direct keyword evidence.",
        audienceMatches.length > 0
          ? `Audience fit: aligns with ${audienceMatches.slice(0, 3).join(", ")}.`
          : "Audience fit: requires manual review.",
        candidate.samplePost
          ? "Activity signal: recent demo content is available for inspection."
          : "Activity signal: recent content is unavailable.",
      ];
      if (seedTerms.length > 0) {
        fitReasons.push(
          seedMatches.length > 0
            ? "Seed similarity: profile topics overlap the supplied reference handle."
            : "Seed similarity: no direct overlap found with the reference handle.",
        );
      }
      return { candidate, fitScore, scoreBreakdown, topics, fitReasons };
    })
    .sort(
      (left, right) =>
        right.fitScore - left.fitScore ||
        left.candidate.handle.localeCompare(right.candidate.handle),
    )
    .slice(0, Math.max(0, Math.min(30, limit)))
    .map(({ candidate, fitScore, scoreBreakdown, topics, fitReasons }, index) => ({
      rank: index + 1,
      handle: candidate.handle,
      name: candidate.name,
      bio: candidate.bio,
      profileUrl: candidate.profileUrl,
      followers: candidate.followers,
      engagementRate: candidate.engagementRate,
      fitScore,
      scoreBreakdown,
      fitReasons,
      topics,
      samplePost: candidate.samplePost,
      samplePostUrl: candidate.samplePostUrl,
      publicContact: candidate.publicContact,
    }));
}

const DEMO_PROFILES = [
  ["demo_growth_guide", "Growth Guide", "practical growth strategy for founders and small teams"],
  ["demo_product_voice", "Product Voice", "product education, launch stories, and buyer insight"],
  ["demo_saas_builder", "SaaS Builder", "bootstrapped SaaS lessons and audience research"],
  ["demo_marketing_lab", "Marketing Lab", "campaign experiments and creator partnerships"],
  ["demo_founder_notes", "Founder Notes", "small-business operations and sustainable growth"],
  ["demo_community_pro", "Community Pro", "community building and trusted recommendations"],
  ["demo_category_scout", "Category Scout", "category trends and emerging customer needs"],
  ["demo_launch_operator", "Launch Operator", "product launches and go-to-market execution"],
  ["demo_buyer_insights", "Buyer Insights", "buyer interviews and purchase decision research"],
  ["demo_demand_studio", "Demand Studio", "demand generation and educational campaigns"],
  ["demo_startup_signal", "Startup Signal", "startup news, founder stories, and market shifts"],
  ["demo_india_founders", "India Founders", "Indian startup ecosystem and founder communities"],
  ["demo_creator_strategy", "Creator Strategy", "creator partnerships and audience-led growth"],
  ["demo_b2b_playbook", "B2B Playbook", "B2B marketing, sales alignment, and pipeline lessons"],
  ["demo_product_marketer", "Product Marketer", "positioning, messaging, and product adoption"],
  ["demo_saas_metrics", "SaaS Metrics", "SaaS benchmarks, retention, and sustainable growth"],
  ["demo_privacy_voice", "Privacy Voice", "privacy technology, trust, and responsible data use"],
  ["demo_analytics_notes", "Analytics Notes", "analytics implementation and decision making"],
  ["demo_bootstrap_daily", "Bootstrap Daily", "bootstrapping tactics and founder-led marketing"],
  ["demo_customer_lens", "Customer Lens", "customer research, segmentation, and user needs"],
  ["demo_growth_engineer", "Growth Engineer", "experimentation, funnels, and technical growth"],
  ["demo_content_craft", "Content Craft", "educational content and clear technical storytelling"],
  ["demo_market_mapper", "Market Mapper", "competitive landscapes and category positioning"],
  ["demo_early_adopters", "Early Adopters", "new software discovery and early-user feedback"],
  ["demo_smb_marketer", "SMB Marketer", "practical marketing for small business teams"],
  ["demo_tech_educator", "Tech Educator", "accessible software education and tutorials"],
  ["demo_revenue_notes", "Revenue Notes", "revenue operations and efficient acquisition"],
  ["demo_founder_network", "Founder Network", "peer advice and trusted founder introductions"],
  ["demo_brand_builder", "Brand Builder", "brand voice, awareness, and memorable campaigns"],
  ["demo_niche_reach", "Niche Reach", "focused communities and high-intent niche audiences"],
] as const;

export function createFallbackResults(
  brief: CampaignBrief,
  limit = 30,
): InfluencerResult[] {
  const candidates: ResearchCandidate[] = DEMO_PROFILES.map(
    ([handle, name, focus], index) => ({
      handle,
      name,
      bio: `Demo profile — ${focus}.`,
      profileUrl: `https://x.com/${handle}`,
      searchableText: [
        focus,
        index < 20 ? brief.business : "",
        index < 10 || index >= 20 ? brief.audience : "",
        index < 15 ? brief.goal : "",
        index < 5 ? brief.seedHandle ?? "" : "",
      ].join(" "),
      topics: [],
      samplePost: index < 25
        ? `Demo post about ${index < 20 ? brief.business : focus} for ${index < 10 ? brief.audience : "a relevant audience"}.`
        : undefined,
    }),
  );
  return rankCandidates(candidates, brief, limit).map((result) => ({
    ...result,
    followers: undefined,
    engagementRate: undefined,
  }));
}
