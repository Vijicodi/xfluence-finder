import assert from "node:assert/strict";
import test from "node:test";

import {
  createFallbackResults,
  normalizeActorRecords,
  rankCandidates,
  validateCampaignBrief,
} from "./core.ts";

const brief = {
  business: "Privacy-first analytics for small SaaS teams",
  audience: "English-speaking startup founders in India",
  goal: "Build product awareness",
  seedHandle: "@privacy_builder",
};

test("validateCampaignBrief trims required values and normalizes the seed handle", () => {
  const result = validateCampaignBrief({
    business: `  ${brief.business}  `,
    audience: ` ${brief.audience} `,
    goal: ` ${brief.goal} `,
    seedHandle: " https://x.com/privacy_builder ",
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.value, brief);
});

test("validateCampaignBrief reports every missing required field", () => {
  const result = validateCampaignBrief({ business: " ", audience: null });

  assert.equal(result.ok, false);
  assert.deepEqual(result.issues, [
    "business is required",
    "audience is required",
    "goal is required",
  ]);
});

test("normalizeActorRecords accepts nested Actor schemas and deduplicates handles", () => {
  const normalized = normalizeActorRecords([
    {
      id: "tweet-1",
      text: "Privacy analytics for SaaS founders without invasive tracking.",
      url: "https://x.com/founder_voice/status/1",
      likeCount: 30,
      retweetCount: 4,
      replyCount: 2,
      author: {
        id: "user-1",
        userName: "@Founder_Voice",
        name: "Founder Voice",
        description: "Writing about SaaS analytics and startup growth.",
        followers: 1200,
      },
    },
    {
      username: "founder_voice",
      displayName: "Founder Voice",
      followersCount: "1,250",
      bio: "SaaS analytics for founders",
    },
    { text: "record without an author" },
  ]);

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].handle, "founder_voice");
  assert.equal(normalized[0].followers, 1250);
  assert.equal(normalized[0].samplePostUrl, "https://x.com/founder_voice/status/1");
  assert.match(normalized[0].searchableText, /privacy analytics/i);
});

test("rankCandidates returns descending bounded scores with plain-language reasons", () => {
  const candidates = normalizeActorRecords([
    {
      username: "privacy_saas",
      name: "Privacy SaaS",
      description: "Privacy-first analytics for SaaS founders in India",
      followersCount: 5000,
      latestTweet: "A practical analytics guide for startup teams",
      latestTweetUrl: "https://x.com/privacy_saas/status/1",
    },
    {
      username: "generic_marketer",
      name: "Generic Marketer",
      description: "General marketing observations",
    },
  ]);

  const ranked = rankCandidates(candidates, brief, 30);

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].handle, "privacy_saas");
  assert.ok(ranked[0].fitScore >= ranked[1].fitScore);
  assert.ok(ranked.every((result) => result.fitScore >= 0 && result.fitScore <= 100));
  assert.ok(ranked.every((result) => result.fitReasons.length > 0));
  assert.deepEqual(ranked.map((result) => result.rank), [1, 2]);
});

test("fallback results are deterministic and visibly use demo identities", () => {
  const first = createFallbackResults(brief, 30);
  const second = createFallbackResults(brief, 30);

  assert.deepEqual(first, second);
  assert.equal(first.length, 30);
  assert.equal(new Set(first.map((result) => result.handle)).size, 30);
  assert.ok(first.every((result) => result.handle.startsWith("demo_")));
  assert.ok(first.every((result) => result.bio.startsWith("Demo profile")));
  assert.ok(first.every((result) => result.followers === undefined));
  assert.ok(first.every((result) => result.fitReasons.length >= 3));
  assert.ok(first.every((result) => result.scoreBreakdown));
  assert.ok(first.every((result) => {
    const scores = Object.values(result.scoreBreakdown);
    return scores.every((score) => typeof score === "number" && score >= 0);
  }));
});
