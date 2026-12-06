import type {
  CampaignBrief,
  ExportRequest,
  ExportResponse,
  ResearchMode,
  ResearchResponse,
} from "./types";

async function postJson<T>(
  url: string,
  body: unknown,
  fetchImpl: typeof fetch,
): Promise<T> {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Request failed with HTTP ${response.status}.`;
    throw new Error(error);
  }
  return data as T;
}

export function requestResearch(
  brief: CampaignBrief,
  fetchImpl: typeof fetch = fetch,
  mode: ResearchMode = "live",
): Promise<ResearchResponse> {
  const url = mode === "demo" ? "/api/research?mode=demo" : "/api/research";
  return postJson<ResearchResponse>(url, brief, fetchImpl);
}

export function requestExport(
  request: ExportRequest,
  fetchImpl: typeof fetch = fetch,
): Promise<ExportResponse> {
  return postJson<ExportResponse>("/api/export", request, fetchImpl);
}
