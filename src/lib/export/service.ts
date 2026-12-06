import type { ExportRequest, ExportResponse } from "../types";
import { buildCsv } from "./csv";
import { appendToGoogleSheet, type GoogleSheetsConfig } from "./sheets";

type ExportEnvironment = Partial<
  Pick<
    NodeJS.ProcessEnv,
    | "GOOGLE_SERVICE_ACCOUNT_EMAIL"
    | "GOOGLE_PRIVATE_KEY"
    | "GOOGLE_SHEET_ID"
  >
>;

function googleSheetsConfig(
  environment: ExportEnvironment,
): GoogleSheetsConfig | undefined {
  const serviceAccountEmail = environment.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = environment.GOOGLE_PRIVATE_KEY?.trim();
  const sheetId = environment.GOOGLE_SHEET_ID?.trim();

  if (!serviceAccountEmail || !privateKey || !sheetId) {
    return undefined;
  }

  return { serviceAccountEmail, privateKey, sheetId };
}
function csvFallback(
  request: ExportRequest,
  warning: string,
  now: Date,
): ExportResponse {
  return {
    mode: "csv",
    csv: buildCsv(request, now),
    warning,
  };
}

export async function executeExport(
  request: ExportRequest,
  environment: ExportEnvironment,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<ExportResponse> {
  const config = googleSheetsConfig(environment);
  if (!config) {
    return csvFallback(
      request,
      "Google Sheets is not configured. A CSV fallback is available. Configure GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, and GOOGLE_SHEET_ID to enable Sheets export.",
      now,
    );
  }

  try {
    const url = await appendToGoogleSheet(request, config, fetchImpl, now);
    return { mode: "google-sheets", url };
  } catch (error) {
    const reason = error instanceof Error ? ` ${error.message}` : "";
    return csvFallback(
      request,
      `Google Sheets export failed.${reason} A CSV fallback is available.`,
      now,
    );
  }
}
