import React, { useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  LogOut,
  RefreshCw,
  Sheet,
  Upload,
} from 'lucide-react';
import { FirebaseConfig, SyncState } from '../types/compost';
import {
  getFirebaseConfigFromEnvOrStorage,
  saveRuntimeFirebaseConfig,
  verifyFirebaseConnection,
} from '../utils/storage';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  DriveFileSummary,
  extractDriveFolderId,
} from '../utils/googleDriveSheets';

interface ReportsBackupSectionProps {
  onOpenReportFilters: () => void;
  onGenerateFullPdf: () => void;
  onExportExcel: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => void;
  onSyncNow: () => Promise<void>;
  onFirebaseConfigChanged?: () => void;
  syncState: SyncState;
  workspaceUser: User | null;
  workspaceNeedsAuth: boolean;
  workspaceBusy: boolean;
  driveFolderId: string;
  onChangeDriveFolderId: (val: string) => void;
  onWorkspaceSignIn: () => Promise<void>;
  onWorkspaceSignOut: () => Promise<void>;
  onSaveExcelToDrive: () => Promise<void>;
  onSaveSheetsToDrive: () => Promise<void>;
  lastSavedExcel: DriveFileSummary | null;
  lastSavedSheet: DriveFileSummary | null;
}

export const ReportsBackupSection: React.FC<ReportsBackupSectionProps> = ({
  onOpenReportFilters,
  onGenerateFullPdf,
  onExportExcel,
  onExportBackup,
  onImportBackupFile,
  onSyncNow,
  onFirebaseConfigChanged,
  syncState,
  workspaceUser,
  workspaceNeedsAuth,
  workspaceBusy,
  driveFolderId,
  onChangeDriveFolderId,
  onWorkspaceSignIn,
  onWorkspaceSignOut,
  onSaveExcelToDrive,
  onSaveSheetsToDrive,
  lastSavedExcel,
  lastSavedSheet,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const existingConfig = getFirebaseConfigFromEnvOrStorage();

  const [projectId, setProjectId] = useState(existingConfig?.projectId || '');
  const [apiKey, setApiKey] = useState(existingConfig?.apiKey || '');
  const [appId, setAppId] = useState(existingConfig?.appId || '');
  const [authDomain, setAuthDomain] = useState(existingConfig?.authDomain || '');
  const [storageBucket, setStorageBucket] = useState(existingConfig?.storageBucket || '');
  const [messagingSenderId, setMessagingSenderId] = useState(
    existingConfig?.messagingSenderId || ''
  );
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [snippetInput, setSnippetInput] = useState('');

  const envConfigured = Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID
  );

  const handleParseFirebaseSnippet = (raw: string) => {
    setSnippetInput(raw);
    const extract = (key: string): string | null => {
      const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
      return raw.match(regex)?.[1]?.trim() || null;
    };
    const foundProjectId = extract('projectId');
    const foundApiKey = extract('apiKey');
    const foundAppId = extract('appId');
    const foundAuthDomain = extract('authDomain');
    const foundStorageBucket = extract('storageBucket');
    const foundSenderId = extract('messagingSenderId');

    if (foundProjectId) setProjectId(foundProjectId);
    if (foundApiKey) setApiKey(foundApiKey);
    if (foundAppId) setAppId(foundAppId);
    if (foundAuthDomain) setAuthDomain(foundAuthDomain);
    if (foundStorageBucket) setStorageBucket(foundStorageBucket);
    if (foundSenderId) setMessagingSenderId(foundSenderId);

    if (foundProjectId && foundApiKey) {
      setVerifyMessage(
        `Campos detectados para el proyecto "${foundProjectId}". Pulsa "Guardar y conectar Firestore" para aplicar.`
      );
    }
  };

  const handleSaveFirebaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId.trim() || !apiKey.trim()) {
      setVerifyMessage('Ingresa al menos Project ID y API Key para habilitar Firestore.');
      return;
    }
    setSavingConfig(true);
    const config: FirebaseConfig = {
      projectId: projectId.trim(),
      apiKey: apiKey.trim(),
      appId: appId.trim(),
      authDomain: authDomain.trim() || `${projectId.trim()}.firebaseapp.com`,
      storageBucket: storageBucket.trim() || `${projectId.trim()}.firebasestorage.app`,
      messagingSenderId: messagingSenderId.trim(),
    };
    await saveRuntimeFirebaseConfig(config);
    const check = await verifyFirebaseConnection();
    setVerifyMessage(check.message);
    setSavingConfig(false);
    if (check.ok) {
      await onSyncNow();
      onFirebaseConfigChanged?.();
    }
  };

  const handleClearFirebaseConfig = async () => {
    await saveRuntimeFirebaseConfig(null);
    setProjectId('');
    setApiKey('');
    setAppId('');
    setAuthDomain('');
    setStorageBucket('');
    setMessagingSenderId('');
    setVerifyMessage('Configuración de Firestore desconectada. El sistema usa almacenamiento local.');
    onFirebaseConfigChanged?.();
  };

  const handleVerify = async () => {
    const res = await verifyFirebaseConnection();
    setVerifyMessage(res.message);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Informes en PDF y Excel</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Reportes ejecutivos en PDF o libro completo en Excel (.xlsx) con todas las hojas del sistema
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={onOpenReportFilters}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Generar Informe PDF con Filtros
              </span>
              <span className="text-xs opacity-90">Finca · Fechas · Gráficas</span>
            </button>

            <button
              type="button"
              onClick={onGenerateFullPdf}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg border border-slate-200 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-500" />
                Informe General Completo del Sistema
              </span>
              <span className="text-xs text-slate-500">Pilas · Material · Registros</span>
            </button>

            <button
              type="button"
              onClick={onExportExcel}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg border border-emerald-200 bg-emerald-50/60 text-sm font-medium text-emerald-900 hover:bg-emerald-50 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                Exportar Todo a Excel (.xlsx)
              </span>
              <span className="text-xs text-emerald-700">6 hojas organizadas</span>
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Respaldo y Migración (JSON)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exporta todos tus datos desde cualquier dispositivo e impórtalos aquí para migrar o respaldar
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4 text-slate-500" />
              Exportar Respaldo
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Importar Respaldo
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackupFile(file);
                e.target.value = '';
              }}
            />
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Incluye pilas, registros diarios, material vegetal, historial de despachos, inventario y
            agenda de entregas. Compatible con respaldos previos de la app.
          </p>
        </div>
      </div>

      {/* Google Drive & Google Sheets */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Google Drive y Google Sheets
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Guarda o actualiza el archivo Excel (.xlsx) y la hoja de cálculo en Google Sheets directo en tu carpeta de Drive.
            </p>
          </div>

          {!workspaceNeedsAuth && workspaceUser ? (
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs text-slate-600">
                Conectado como <strong className="text-slate-900">{workspaceUser.email}</strong>
              </span>
              <button
                type="button"
                onClick={() => void onWorkspaceSignOut()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Cerrar sesión
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void onWorkspaceSignIn()}
              disabled={workspaceBusy}
              className="gsi-material-button inline-flex items-center gap-3 rounded-lg border border-[#747775] bg-white px-4 py-2 text-sm font-medium text-[#1f1f1f] hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer self-start sm:self-auto"
            >
              <span className="gsi-material-button-icon block h-5 w-5 shrink-0">
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="block h-5 w-5"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </span>
              <span className="gsi-material-button-contents">Sign in with Google</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-6">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Carpeta destino en Google Drive (URL o ID)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={driveFolderId}
                onChange={(e) => onChangeDriveFolderId(e.target.value)}
                placeholder={DEFAULT_DRIVE_FOLDER_ID}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
              />
              <a
                href={`https://drive.google.com/drive/folders/${encodeURIComponent(extractDriveFolderId(driveFolderId))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Abrir carpeta
              </a>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Preconfigurada en <span className="font-medium text-slate-700">Mi unidad &gt; App_Google AI Studio &gt; Mantenimiento</span>.
            </p>
          </div>

          <div className="lg:col-span-6 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={workspaceBusy}
              onClick={() => void onSaveSheetsToDrive()}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              <Sheet className="h-4 w-4" />
              {workspaceBusy ? 'Procesando...' : 'Guardar en Google Sheets (Drive)'}
            </button>
            <button
              type="button"
              disabled={workspaceBusy}
              onClick={() => void onSaveExcelToDrive()}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-emerald-700 text-emerald-800 bg-emerald-50/70 text-xs font-medium hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {workspaceBusy ? 'Procesando...' : 'Subir Excel (.xlsx) a Drive'}
            </button>
          </div>
        </div>

        {(lastSavedSheet || lastSavedExcel) && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-4 text-xs">
            {lastSavedSheet && (
              <a
                href={lastSavedSheet.webViewLink || `https://docs.google.com/spreadsheets/d/${lastSavedSheet.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-emerald-700 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir Google Sheet: {lastSavedSheet.name}
              </a>
            )}
            {lastSavedExcel && (
              <a
                href={lastSavedExcel.webViewLink || `https://drive.google.com/file/d/${lastSavedExcel.id}/view`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir Excel en Drive: {lastSavedExcel.name}
              </a>
            )}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sincronización en la Nube (Firebase Firestore para Vercel)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {existingConfig
                ? `Proyecto configurado: ${existingConfig.projectId}. Puedes pegarlo aquí o definir VITE_FIREBASE_* en Vercel.`
                : 'Define variables VITE_FIREBASE_* en Vercel o pega tu configuración de Firebase aquí.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVerify}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verificar conexión
            </button>
            <button
              type="button"
              onClick={() => void onSyncNow()}
              disabled={syncState === 'syncing'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
              Sincronizar ahora
            </button>
          </div>
        </div>

        {verifyMessage && (
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
            <Cloud className="h-4 w-4 text-slate-500 shrink-0" />
            <span>{verifyMessage}</span>
          </div>
        )}

        <form onSubmit={handleSaveFirebaseConfig} className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Pegar código <span className="font-mono">firebaseConfig</span> completo (opcional, autocompleta los campos)
            </label>
            <textarea
              rows={3}
              value={snippetInput}
              onChange={(e) => handleParseFirebaseSnippet(e.target.value)}
              placeholder={'const firebaseConfig = {\n  apiKey: "...",\n  projectId: "...",\n  ...\n};'}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono bg-slate-50/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Project ID
            </label>
            <input
              type="text"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              placeholder="mi-proyecto-firebase"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Web API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="VITE_FIREBASE_API_KEY"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              App ID
            </label>
            <input
              type="text"
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
              placeholder="1:...:web:..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Auth Domain (opcional)
            </label>
            <input
              type="text"
              value={authDomain}
              onChange={(e) => setAuthDomain(e.target.value)}
              placeholder="proyecto.firebaseapp.com"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Storage Bucket (opcional)
            </label>
            <input
              type="text"
              value={storageBucket}
              onChange={(e) => setStorageBucket(e.target.value)}
              placeholder="proyecto.firebasestorage.app"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Messaging Sender ID (opcional)
            </label>
            <input
              type="text"
              value={messagingSenderId}
              onChange={(e) => setMessagingSenderId(e.target.value)}
              placeholder="1234567890"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
            />
          </div>

          <div className="md:col-span-3 flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={savingConfig}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer"
            >
              {savingConfig ? 'Conectando...' : 'Guardar y conectar Firestore'}
            </button>
            {existingConfig && (
              <button
                type="button"
                onClick={handleClearFirebaseConfig}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Desconectar Firestore
              </button>
            )}
            {envConfigured && (
              <span className="text-[11px] text-slate-500">
                Nota: los campos guardados aquí tienen prioridad sobre VITE_FIREBASE_* en este navegador.
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
