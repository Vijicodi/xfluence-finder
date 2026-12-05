import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import type { ExportRequest } from "../types";
import { buildCsv } from "./csv";
import { executeExport } from "./service";
import { appendToGoogleSheet } from "./sheets";
import { validateExportRequest } from "./validation";

const request: ExportRequest = {
  brief: {
    business: "Developer tools",
    audience: "TypeScript teams",
    goal: "Product awareness",
  },
  sourceMode: "apify-live",
  results: [
    {
      rank: 1,
      handle: "@ada",
      name: "Ada Lovelace",
      bio: "Computing pioneer",
      profileUrl: "https://x.com/ada",
      followers: 1200,
      engagementRate: 3.5,
      fitScore: 94,
      fitReasons: ["Posts about TypeScript", "Reaches engineering teams"],
      topics: ["TypeScript", "Developer experience"],
      samplePost: "A useful post",
      samplePostUrl: "https://x.com/ada/status/1",
      publicContact: "hello@example.com",
    },
  ],
};

test("buildCsv emits the fixed 18-column export in contract order", () => {
  const csv = buildCsv(request, new Date("2026-12-05T10:30:00.000Z"));

  assert.equal(
    csv,
    [
      "Search timestamp,Industry,Sub-industry,Product or service,Target audience,Campaign goal,Rank,Handle,Display name,Profile URL,Estimated fit score,Topics,Followers,Estimated engagement,Why it fits,Relevant post URLs,Public contact,Data freshness",
      '2026-12-05T10:30:00.000Z,Developer tools,,Developer tools,TypeScript teams,Product awareness,1,@ada,Ada Lovelace,https://x.com/ada,94,"TypeScript; Developer experience",1200,3.5,"Posts about TypeScript | Reaches engineering teams",https://x.com/ada/status/1,hello@example.com,',
    ].join("\r\n"),
  );
});

test("buildCsv escapes spreadsheet formulas, quotes, commas, and newlines", () => {
  const unsafeRequest: ExportRequest = {
    ...request,
    brief: { ...request.brief, business: "=SUM(1,2)" },
    results: [
      {
        ...request.results[0],
        name: 'Ada "AI"\nSmith',
        publicContact: "+441234",
      },
    ],
  };

  const csv = buildCsv(unsafeRequest, new Date("2026-12-05T10:30:00.000Z"));

  assert.match(csv, /"'=SUM\(1,2\)"/);
  assert.match(csv, /"Ada ""AI""\nSmith"/);
  assert.match(csv, /,'\+441234,/);
});

test("validateExportRequest rejects empty selections and accepts a valid request", () => {
  assert.deepEqual(validateExportRequest(request), { ok: true, data: request });

  const invalid = validateExportRequest({ ...request, results: [] });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.match(invalid.error, /at least one/i);
  }
});

test("executeExport returns a CSV fallback with a configuration warning", async () => {
  const response = await executeExport(
    request,
    {},
    fetch,
    new Date("2026-12-05T10:30:00.000Z"),
  );

  assert.equal(response.mode, "csv");
  assert.match(response.csv ?? "", /^Search timestamp,/);
  assert.match(response.warning ?? "", /Google Sheets is not configured/i);
});

test("appendToGoogleSheet writes headers to an empty sheet and appends raw rows", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 1024 });
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const responses = [
    new Response(JSON.stringify({ access_token: "test-token" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
    new Response(JSON.stringify({ range: "Sheet1!A1:R1", values: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
    new Response(JSON.stringify({ updates: { updatedRows: 2 } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  ];
  const fakeFetch: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    const response = responses.shift();
    assert.ok(response, "unexpected fetch call");
    return response;
  };

  const url = await appendToGoogleSheet(
    request,
    {
      serviceAccountEmail: "service@example.iam.gserviceaccount.com",
      privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      sheetId: "sheet-123",
    },
    fakeFetch,
    new Date("2026-12-05T10:30:00.000Z"),
  );

  assert.equal(url, "https://docs.google.com/spreadsheets/d/sheet-123/edit");
  assert.equal(calls.length, 3);
  assert.match(calls[2].url, /:append\?valueInputOption=RAW&insertDataOption=INSERT_ROWS$/);
  assert.equal(calls[2].init?.headers instanceof Headers, true);
  const body = JSON.parse(String(calls[2].init?.body)) as { values: unknown[][] };
  assert.equal(body.values.length, 2);
  assert.equal(body.values[0].length, 18);
  assert.equal(body.values[1][7], "@ada");
});

