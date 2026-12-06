import assert from "node:assert/strict";
import test from "node:test";

import type { ExportRequest, ResearchResponse } from "./types";
import { requestExport, requestResearch } from "./client";

const response: ResearchResponse = {
  brief: {
    business: "Privacy analytics",
    audience: "SaaS founders",
    goal: "Awareness",
  },
  sourceMode: "fallback",
  results: [],
  generatedAt: "2026-12-05T12:00:00.000Z",
  warning: "Demo data",
};

test("requestResearch returns the typed response from the research endpoint", async () => {
  const fetchImpl: typeof fetch = async (input, init) => {
    assert.equal(String(input), "/api/research");
    assert.equal(init?.method, "POST");
    return Response.json(response);
  };

  assert.deepEqual(
    await requestResearch(response.brief, fetchImpl),
    response,
  );
});

test("requestResearch surfaces the server's actionable error", async () => {
  const fetchImpl: typeof fetch = async () =>
    Response.json(
      { error: "Complete the three campaign questions." },
      { status: 400 },
    );

  await assert.rejects(
    requestResearch(response.brief, fetchImpl),
    /Complete the three campaign questions/,
  );
});

test("requestResearch explicitly selects the 30-profile demo mode", async () => {
  const fetchImpl: typeof fetch = async (input) => {
    assert.equal(String(input), "/api/research?mode=demo");
    return Response.json(response);
  };

  await requestResearch(response.brief, fetchImpl, "demo");
});

test("requestExport returns CSV fallback data for the selected results", async () => {
  const request: ExportRequest = {
    brief: response.brief,
    sourceMode: "fallback",
    results: [],
  };
  const fetchImpl: typeof fetch = async (input, init) => {
    assert.equal(String(input), "/api/export");
    assert.equal(init?.method, "POST");
    return Response.json({ mode: "csv", csv: "header\r\nvalue" });
  };

  assert.deepEqual(await requestExport(request, fetchImpl), {
    mode: "csv",
    csv: "header\r\nvalue",
  });
});
