import type { ExportRequest } from "../types";
import { buildExportRows, EXPORT_HEADERS, type ExportCell } from "./columns";

function encodeCsvCell(value: ExportCell): string {
  const serialized = String(value);
  if (!/[",\r\n]/.test(serialized)) {
    return serialized;
  }

  return `"${serialized.replaceAll('"', '""')}"`;
}
export function buildCsv(
  request: ExportRequest,
  now: Date = new Date(),
): string {
  const rows: ExportCell[][] = [
    [...EXPORT_HEADERS],
    ...buildExportRows(request, now),
  ];

  return rows.map((row) => row.map(encodeCsvCell).join(",")).join("\r\n");
}
