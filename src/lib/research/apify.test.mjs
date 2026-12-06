import assert from "node:assert/strict";
import test from "node:test";

import { buildActorInput, fetchApifyRecords, normalizeActorId } from "./apify.ts";

test("normalizeActorId accepts owner/name and owner~name forms", () => {
  assert.equal(normalizeActorId("owner/x-scraper"), "owner~x-scraper");
  assert.equal(normalizeActorId("owner~x-scraper"), "owner~x-scraper");
});

test("buildActorInput keeps Actor-specific fields behind the adapter", () => {
  const input = buildActorInput({
    business: "Developer tools for React teams",
    audience: "Frontend engineers",
    goal: "Product awareness",
    seedHandle: "react_teacher",
  });

  assert.equal(input.maxItems, 10);
  assert.deepEqual(input.twitterHandles, ["react_teacher"]);
  assert.equal(input.sort, "Top");
  assert.equal(input.tweetLanguage, "en");
  assert.equal(input.includeSearchTerms, true);
  assert.ok(input.searchTerms.some((term) => term.includes("Developer tools")));
  assert.ok(input.searchTerms.every((term) => term.length <= 180));
});

test("fetchApifyRecords calls the synchronous dataset endpoint without exposing the token in the URL", async () => {
  let request;
  const fetchImpl = async (url, init) => {
    request = { url: String(url), init };
    return new Response(JSON.stringify([{ username: "react_teacher" }]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  const records = await fetchApifyRecords({
    token: "secret-token",
    actorId: "owner/x-scraper",
    brief: {
      business: "Developer tools",
      audience: "Frontend engineers",
      goal: "Awareness",
    },
    fetchImpl,
  });

  assert.deepEqual(records, [{ username: "react_teacher" }]);
  assert.match(request.url, /acts\/owner~x-scraper\/run-sync-get-dataset-items/);
  assert.doesNotMatch(request.url, /secret-token/);
  assert.equal(request.init.method, "POST");
  assert.equal(request.init.headers.Authorization, "Bearer secret-token");
});
