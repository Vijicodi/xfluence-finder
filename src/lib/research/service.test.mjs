import assert from "node:assert/strict";
import test from "node:test";

import {
  CampaignBriefError,
  executeDemoResearch,
  executeResearch,
} from "./service.ts";

const brief = {
  business: "Privacy analytics",
  audience: "SaaS founders in India",
  goal: "Build product awareness",
};

test("executeResearch returns ranked live results when Apify is configured", async () => {
  const fetchImpl = async () =>
    new Response(
      JSON.stringify([
        {
          username: "privacy_builder",
          name: "Privacy Builder",
          description: "Privacy analytics for SaaS founders in India",
          followersCount: 2400,
          latestTweet: "A guide to privacy-first product analytics",
        },
      ]),
      { status: 200, headers: { "content-type": "application/json" } },
    );

  const result = await executeResearch(
    brief,
    { APIFY_TOKEN: "token", APIFY_ACTOR_ID: "owner/x-scraper" },
    fetchImpl,
    new Date("2026-12-05T12:00:00.000Z"),
  );

  assert.equal(result.sourceMode, "apify-live");
  assert.equal(result.results[0].handle, "privacy_builder");
  assert.equal(result.generatedAt, "2026-12-05T12:00:00.000Z");
  assert.equal(result.warning, undefined);
});

test("executeResearch uses labeled deterministic fallback without Apify configuration", async () => {
  const first = await executeResearch(brief, {}, fetch);
  const second = await executeResearch(brief, {}, fetch);

  assert.equal(first.sourceMode, "fallback");
  assert.match(first.warning ?? "", /not configured/i);
  assert.deepEqual(first.results, second.results);
  assert.ok(first.results.every((result) => result.handle.startsWith("demo_")));
});

test("executeDemoResearch always returns all 30 labeled demo profiles", () => {
  const result = executeDemoResearch(
    brief,
    new Date("2026-12-05T12:00:00.000Z"),
  );

  assert.equal(result.sourceMode, "fallback");
  assert.equal(result.results.length, 30);
  assert.match(result.warning ?? "", /demo mode/i);
  assert.ok(result.results.every((item) => item.handle.startsWith("demo_")));
});

test("executeResearch degrades to fallback when the provider fails", async () => {
  const fetchImpl = async () => new Response("unavailable", { status: 503 });
  const result = await executeResearch(
    brief,
    { APIFY_TOKEN: "token", APIFY_ACTOR_ID: "owner/x-scraper" },
    fetchImpl,
  );

  assert.equal(result.sourceMode, "fallback");
  assert.match(result.warning ?? "", /Apify returned HTTP 503/);
  assert.ok(result.results.length > 0);
});

test("executeResearch rejects incomplete briefs before calling the provider", async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return new Response("[]");
  };

  await assert.rejects(
    executeResearch(
      { business: "", audience: " ", goal: "" },
      { APIFY_TOKEN: "token", APIFY_ACTOR_ID: "owner/x-scraper" },
      fetchImpl,
    ),
    (error) => {
      assert.ok(error instanceof CampaignBriefError);
      assert.deepEqual(error.issues, [
        "business is required",
        "audience is required",
        "goal is required",
      ]);
      return true;
    },
  );
  assert.equal(called, false);
});
