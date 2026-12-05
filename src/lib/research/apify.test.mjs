import assert from "node:assert/strict";
import test from "node:test";

import { buildActorInput, normalizeActorId } from "./apify.ts";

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

  assert.equal(input.maxItems, 60);
  assert.deepEqual(input.handles, ["react_teacher"]);
  assert.ok(input.searchTerms.some((term) => term.includes("Developer tools")));
  assert.ok(input.searchTerms.every((term) => term.length <= 180));
});
