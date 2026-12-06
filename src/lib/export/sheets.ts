import { createSign } from "node:crypto";

import type { ExportRequest } from "../types";
import { buildExportRows, EXPORT_HEADERS } from "./columns";

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";

export type GoogleSheetsConfig = {
  serviceAccountEmail: string;
  privateKey: string;
  sheetId: string;
};

function base64Url(value: string | Buffer): string {
  return Buffer.from(value)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function createServiceAccountAssertion(
  config: GoogleSheetsConfig,
  now: Date,
): string {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(
    JSON.stringify({
      iss: config.serviceAccountEmail,
      scope: SHEETS_SCOPE,
      aud: TOKEN_ENDPOINT,
      iat: issuedAt,
      exp: issuedAt + 3600,
    }),
  );
  const unsignedToken = `${header}.${claims}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsignedToken);
  signer.end();
  const privateKey = config.privateKey.replaceAll("\\n", "\n");
  const signature = signer.sign(privateKey);

  return `${unsignedToken}.${base64Url(signature)}`;
}

async function getAccessToken(
  config: GoogleSheetsConfig,
  fetchImpl: typeof fetch,
  now: Date,
): Promise<string> {
  const assertion = createServiceAccountAssertion(config, now);
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });
  const response = await fetchImpl(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!response.ok) {
    throw new Error(`Google authentication returned HTTP ${response.status}.`);
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("access_token" in data) ||
    typeof data.access_token !== "string"
  ) {
    throw new Error("Google authentication did not return an access token.");
  }

  return data.access_token;
}

function hasExpectedHeaders(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === EXPORT_HEADERS.length &&
    value.every((cell, index) => cell === EXPORT_HEADERS[index])
  );
}

export async function appendToGoogleSheet(
  request: ExportRequest,
  config: GoogleSheetsConfig,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<string> {
  const accessToken = await getAccessToken(config, fetchImpl, now);
  const sheetId = encodeURIComponent(config.sheetId);
  const valuesApi = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values`;
  const headers = new Headers({
    authorization: `Bearer ${accessToken}`,
    "content-type": "application/json",
  });
  const firstRowResponse = await fetchImpl(`${valuesApi}/A1%3AR1`, { headers });

  if (!firstRowResponse.ok) {
    throw new Error(`Google Sheets returned HTTP ${firstRowResponse.status}.`);
  }

  const firstRowData: unknown = await firstRowResponse.json();
  const existingValues =
    typeof firstRowData === "object" &&
    firstRowData !== null &&
    "values" in firstRowData &&
    Array.isArray(firstRowData.values)
      ? firstRowData.values
      : [];
  const firstRow = existingValues[0];

  if (firstRow !== undefined && !hasExpectedHeaders(firstRow)) {
    throw new Error("The configured Google Sheet does not use the expected columns.");
  }

  const values = [
    ...(firstRow === undefined ? [[...EXPORT_HEADERS]] : []),
    ...buildExportRows(request, now),
  ];
  const appendUrl =
    `${valuesApi}/A%3AR:append` +
    "?valueInputOption=RAW&insertDataOption=INSERT_ROWS";
  const appendResponse = await fetchImpl(appendUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({ majorDimension: "ROWS", values }),
  });

  if (!appendResponse.ok) {
    throw new Error(`Google Sheets append returned HTTP ${appendResponse.status}.`);
  }

  return `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
}
