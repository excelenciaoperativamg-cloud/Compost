import {
  buildCompostExcelArrayBuffer,
  buildCompostSheetsData,
  CompostExportParams,
} from './excelExport';
import { clearWorkspaceAccessToken, getWorkspaceAccessToken } from './googleWorkspaceAuth';

export const DEFAULT_DRIVE_FOLDER_ID = '1mEKZPJcL9Nx3au8x3nAd868YRDdP71BU';
export const DEFAULT_EXCEL_FILENAME = 'CompostOps - Datos.xlsx';
export const DEFAULT_SHEET_FILENAME = 'CompostOps - Base de Datos';

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MIME_GSHEET = 'application/vnd.google-apps.spreadsheet';

export interface DriveFileSummary {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export interface DriveFolderInfo {
  id: string;
  name: string;
  webViewLink?: string;
}

export class WorkspaceAuthExpiredError extends Error {
  constructor(message = 'La sesión de Google ha expirado. Inicia sesión nuevamente.') {
    super(message);
    this.name = 'WorkspaceAuthExpiredError';
  }
}

function requireToken(): string {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new WorkspaceAuthExpiredError('Debes iniciar sesión con Google para continuar.');
  }
  return token;
}

async function workspaceFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = requireToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(url, { ...init, headers });
  if (response.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthExpiredError(
      'Tu autorización temporal de Google venció. Inicia sesión con Google nuevamente.'
    );
  }
  if (!response.ok) {
    let detail = `Error HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // keep generic detail
    }
    throw new Error(detail);
  }
  return response;
}

export function extractDriveFolderId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return DEFAULT_DRIVE_FOLDER_ID;
  const match = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match?.[1]) return match[1];
  return trimmed;
}

export async function getDriveFolderInfo(folderId: string): Promise<DriveFolderInfo> {
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,webViewLink&supportsAllDrives=true`
  );
  return (await res.json()) as DriveFolderInfo;
}

export async function findFileInFolder(
  folderId: string,
  fileName: string,
  mimeType: string
): Promise<DriveFileSummary | null> {
  const escaped = fileName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${folderId}' in parents and name = '${escaped}' and mimeType = '${mimeType}' and trashed = false`
  );
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink,modifiedTime)&supportsAllDrives=true&includeItemsFromAllDrives=true`
  );
  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function inspectDriveTarget(
  folderId: string,
  mode: 'excel' | 'sheets',
  fileName?: string
): Promise<{
  folder: DriveFolderInfo;
  existingFile: DriveFileSummary | null;
  targetName: string;
}> {
  const cleanFolderId = extractDriveFolderId(folderId);
  const targetName =
    fileName?.trim() || (mode === 'excel' ? DEFAULT_EXCEL_FILENAME : DEFAULT_SHEET_FILENAME);
  const mimeType = mode === 'excel' ? MIME_XLSX : MIME_GSHEET;

  const [folder, existingFile] = await Promise.all([
    getDriveFolderInfo(cleanFolderId),
    findFileInFolder(cleanFolderId, targetName, mimeType),
  ]);

  return { folder, existingFile, targetName };
}

export async function uploadExcelToDriveFolder(
  params: CompostExportParams,
  folderId: string,
  existingFileId?: string | null,
  fileName = DEFAULT_EXCEL_FILENAME
): Promise<DriveFileSummary> {
  const cleanFolderId = extractDriveFolderId(folderId);
  const xlsxBuffer = buildCompostExcelArrayBuffer(params);

  const boundary = `compostops_xlsx_${Date.now()}`;
  const metadata = existingFileId
    ? { name: fileName, mimeType: MIME_XLSX }
    : { name: fileName, mimeType: MIME_XLSX, parents: [cleanFolderId] };

  const multipartBody = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
      `--${boundary}\r\nContent-Type: ${MIME_XLSX}\r\n\r\n`,
      xlsxBuffer,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,webViewLink,modifiedTime&supportsAllDrives=true`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,modifiedTime&supportsAllDrives=true`;

  const res = await workspaceFetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    body: multipartBody,
  });
  return (await res.json()) as DriveFileSummary;
}

interface SpreadsheetMetadata {
  sheets?: Array<{
    properties?: {
      sheetId: number;
      title: string;
    };
  }>;
}

export async function syncGoogleSheetInFolder(
  params: CompostExportParams,
  folderId: string,
  existingFileId?: string | null,
  fileName = DEFAULT_SHEET_FILENAME
): Promise<DriveFileSummary> {
  const cleanFolderId = extractDriveFolderId(folderId);
  const sheetDefs = buildCompostSheetsData(params);

  let targetFile: DriveFileSummary;

  if (existingFileId) {
    const fileRes = await workspaceFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFileId)}?fields=id,name,webViewLink,modifiedTime&supportsAllDrives=true`
    );
    targetFile = (await fileRes.json()) as DriveFileSummary;
  } else {
    const createRes = await workspaceFetch(
      'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink,modifiedTime&supportsAllDrives=true',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fileName,
          mimeType: MIME_GSHEET,
          parents: [cleanFolderId],
        }),
      }
    );
    targetFile = (await createRes.json()) as DriveFileSummary;
  }

  // Inspect existing tabs in the spreadsheet (never assume tab names)
  const metaRes = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetFile.id)}?fields=sheets.properties`
  );
  const meta = (await metaRes.json()) as SpreadsheetMetadata;
  const existingTabs = (meta.sheets || [])
    .map((s) => s.properties)
    .filter((p): p is { sheetId: number; title: string } => Boolean(p));

  const existingTitles = new Set(existingTabs.map((t) => t.title));
  const targetTitles = new Set(sheetDefs.map((d) => d.name));

  const requests: Array<Record<string, unknown>> = [];

  for (const def of sheetDefs) {
    if (!existingTitles.has(def.name)) {
      requests.push({
        addSheet: {
          properties: {
            title: def.name,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      });
    }
  }

  // Delete extraneous default sheet tabs once our tabs are guaranteed present
  for (const tab of existingTabs) {
    if (!targetTitles.has(tab.title)) {
      requests.push({
        deleteSheet: { sheetId: tab.sheetId },
      });
    }
  }

  if (requests.length > 0) {
    await workspaceFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetFile.id)}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests }),
      }
    );
  }

  // Clear existing ranges across target tabs
  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetFile.id)}/values:batchClear`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ranges: sheetDefs.map((d) => `'${d.name}'!A:Z`),
      }),
    }
  );

  // Populate headers and data rows
  const valueData = sheetDefs.map((def) => {
    const rowsAsArrays = def.rows.map((row) =>
      def.headers.map((header) => {
        const val = row[header];
        return val === undefined || val === null ? '' : val;
      })
    );
    return {
      range: `'${def.name}'!A1`,
      majorDimension: 'ROWS',
      values: [def.headers, ...rowsAsArrays],
    };
  });

  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(targetFile.id)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueData,
      }),
    }
  );

  return targetFile;
}
