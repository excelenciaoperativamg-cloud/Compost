import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import {
  collection,
  doc,
  Firestore,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import {
  BackupPayload,
  CompostInventory,
  CompostSale,
  DailyRecord,
  DeliverySchedule,
  FirebaseConfig,
  Pile,
  VegetableMaterial,
} from '../types/compost';

const STORAGE_KEYS = {
  piles: 'compostPiles',
  records: 'compostRecords',
  materials: 'vegetableMaterials',
  sales: 'compostSales',
  inventory: 'compostInventory',
  schedules: 'siftedDeliverySchedules',
  firebaseConfig: 'compostFirebaseConfig',
  lastCloudSyncAt: 'compostLastCloudSyncAt',
} as const;

export interface AppDataState {
  piles: Pile[];
  dailyRecords: DailyRecord[];
  vegetableMaterials: VegetableMaterial[];
  compostSales: CompostSale[];
  compostInventory: CompostInventory;
  siftedDeliverySchedules: DeliverySchedule[];
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedConfigKey = '';

function parseFirebaseConfigText(raw?: string): FirebaseConfig | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FirebaseConfig>;
    if (parsed.apiKey && parsed.projectId) {
      return {
        apiKey: parsed.apiKey,
        authDomain: parsed.authDomain || `${parsed.projectId}.firebaseapp.com`,
        projectId: parsed.projectId,
        storageBucket: parsed.storageBucket || `${parsed.projectId}.firebasestorage.app`,
        messagingSenderId: parsed.messagingSenderId || '',
        appId: parsed.appId || '',
        measurementId: parsed.measurementId,
      };
    }
  } catch {
    // fall back to extracting key/value pairs from JS snippet
  }

  const extract = (key: string): string | undefined => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    return raw.match(regex)?.[1]?.trim() || undefined;
  };
  const apiKey = extract('apiKey');
  const projectId = extract('projectId');
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain: extract('authDomain') || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: extract('storageBucket') || `${projectId}.firebasestorage.app`,
    messagingSenderId: extract('messagingSenderId') || '',
    appId: extract('appId') || '',
    measurementId: extract('measurementId'),
  };
}

export function getFirebaseConfigFromEnvOrStorage(): FirebaseConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.firebaseConfig);
    const localParsed = parseFirebaseConfigText(raw || undefined);
    if (localParsed) return localParsed;
  } catch {
    // ignore storage parse error and fall back to env vars
  }

  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;

  if (envApiKey && envProjectId) {
    return {
      apiKey: envApiKey,
      authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string) || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string) || `${envProjectId}.firebasestorage.app`,
      messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string) || '',
      appId: (import.meta.env.VITE_FIREBASE_APP_ID as string) || '',
      measurementId: (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string) || undefined,
    };
  }

  const combinedEnv =
    (import.meta.env.VITE_FIREBASE as string | undefined) ||
    (import.meta.env.VITE_FIREBASE_CONFIG as string | undefined) ||
    envApiKey;
  return parseFirebaseConfigText(combinedEnv);
}

export async function saveRuntimeFirebaseConfig(config: FirebaseConfig | null): Promise<void> {
  if (!config) {
    localStorage.removeItem(STORAGE_KEYS.firebaseConfig);
  } else {
    localStorage.setItem(STORAGE_KEYS.firebaseConfig, JSON.stringify(config));
  }
  if (cachedApp) {
    try {
      await deleteApp(cachedApp);
    } catch {
      // ignore cleanup error
    }
    cachedApp = null;
    cachedDb = null;
    cachedConfigKey = '';
  }
}

function getFirestoreClient(): { db: Firestore; projectId: string } | null {
  const config = getFirebaseConfigFromEnvOrStorage();
  if (!config) return null;

  const key = `${config.projectId}:${config.appId}:${config.apiKey}`;
  if (cachedDb && cachedConfigKey === key) {
    return { db: cachedDb, projectId: config.projectId };
  }

  try {
    const existing = getApps().find((a) => a.name === 'compost-sync');
    if (existing) {
      cachedApp = existing;
    } else {
      cachedApp = initializeApp(config, 'compost-sync');
    }
    cachedDb = getFirestore(cachedApp);
    cachedConfigKey = key;
    return { db: cachedDb, projectId: config.projectId };
  } catch (error) {
    console.warn('No se pudo inicializar Firebase:', error);
    return null;
  }
}

function getLocalCollection<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getItemTimestamp(item: { updatedAt?: string; createdAt?: string }): number {
  const ts = item.updatedAt || item.createdAt || 0;
  const time = new Date(ts).getTime();
  return Number.isFinite(time) ? time : 0;
}

function mergeCollectionsByKey<T extends { updatedAt?: string; createdAt?: string }>(
  primary: T[],
  secondary: T[],
  keyProp: keyof T
): T[] {
  const merged = new Map<unknown, T>();
  (primary || []).forEach((item) => {
    if (item && item[keyProp] != null) merged.set(item[keyProp], item);
  });
  (secondary || []).forEach((item) => {
    if (!item || item[keyProp] == null) return;
    const key = item[keyProp];
    const existing = merged.get(key);
    if (!existing || getItemTimestamp(item) >= getItemTimestamp(existing)) {
      merged.set(key, item);
    }
  });
  return Array.from(merged.values());
}

function mergeDailyRecords(primary: DailyRecord[], secondary: DailyRecord[]): DailyRecord[] {
  const getKey = (r: DailyRecord) => `${r.pileNumber}|${r.date}`;
  const merged = new Map<string, DailyRecord>();
  (primary || []).forEach((r) => merged.set(getKey(r), r));
  (secondary || []).forEach((r) => {
    const key = getKey(r);
    const existing = merged.get(key);
    if (!existing || getItemTimestamp(r) >= getItemTimestamp(existing)) {
      merged.set(key, r);
    }
  });
  return Array.from(merged.values());
}

function normalizePiles(piles: Pile[]): Pile[] {
  let maxId = piles.reduce(
    (max, pile) => (typeof pile.id === 'number' && pile.id > max ? pile.id : max),
    0
  );
  return piles.map((pile) => {
    const id = pile.id || ++maxId;
    return {
      ...pile,
      id,
      initialVolume: pile.initialVolume === undefined ? 90 : pile.initialVolume,
      isAutoCreated: pile.initialVolume === undefined ? false : pile.isAutoCreated,
    };
  });
}

export function loadLocalData(): AppDataState {
  const piles = normalizePiles(getLocalCollection<Pile>(STORAGE_KEYS.piles));
  const dailyRecords = getLocalCollection<DailyRecord>(STORAGE_KEYS.records);
  const vegetableMaterials = getLocalCollection<VegetableMaterial>(STORAGE_KEYS.materials);
  const compostSales = getLocalCollection<CompostSale>(STORAGE_KEYS.sales);
  const siftedDeliverySchedules = getLocalCollection<DeliverySchedule>(STORAGE_KEYS.schedules);

  let compostInventory: CompostInventory = { bulk: 0, sifted: 0 };
  try {
    const rawInv = localStorage.getItem(STORAGE_KEYS.inventory);
    if (rawInv) {
      const parsed = JSON.parse(rawInv) as Partial<CompostInventory>;
      compostInventory = {
        bulk: Number(parsed.bulk) || 0,
        sifted: Number(parsed.sifted) || 0,
      };
    }
  } catch {
    compostInventory = { bulk: 0, sifted: 0 };
  }

  return {
    piles,
    dailyRecords,
    vegetableMaterials,
    compostSales,
    compostInventory,
    siftedDeliverySchedules,
  };
}

export function saveLocalData(state: AppDataState): void {
  localStorage.setItem(STORAGE_KEYS.piles, JSON.stringify(state.piles));
  localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(state.dailyRecords));
  localStorage.setItem(STORAGE_KEYS.materials, JSON.stringify(state.vegetableMaterials));
  localStorage.setItem(STORAGE_KEYS.sales, JSON.stringify(state.compostSales));
  localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(state.compostInventory));
  localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(state.siftedDeliverySchedules));
}

export async function saveDataWithSync(
  state: AppDataState
): Promise<{ synced: boolean; error?: string }> {
  saveLocalData(state);
  const client = getFirestoreClient();
  if (!client) {
    return { synced: false };
  }

  try {
    const now = new Date().toISOString();
    const { db } = client;
    await Promise.all([
      setDoc(doc(db, 'data', 'piles'), { data: state.piles, timestamp: now, version: '1.0' }),
      setDoc(doc(db, 'data', 'records'), { data: state.dailyRecords, timestamp: now, version: '1.0' }),
      setDoc(doc(db, 'data', 'materials'), {
        data: state.vegetableMaterials,
        timestamp: now,
        version: '1.0',
      }),
      setDoc(doc(db, 'data', 'sales'), { data: state.compostSales, timestamp: now, version: '1.0' }),
      setDoc(doc(db, 'data', 'inventory'), {
        data: state.compostInventory,
        timestamp: now,
        version: '1.0',
      }),
      setDoc(doc(db, 'data', 'schedules'), {
        data: state.siftedDeliverySchedules,
        timestamp: now,
        version: '1.0',
      }),
    ]);
    localStorage.setItem(STORAGE_KEYS.lastCloudSyncAt, now);
    return { synced: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error de sincronización';
    return { synced: false, error: message };
  }
}

export async function loadDataWithSync(): Promise<{
  state: AppDataState;
  synced: boolean;
  projectId?: string;
  error?: string;
}> {
  const local = loadLocalData();
  const client = getFirestoreClient();
  if (!client) {
    return { state: local, synced: false };
  }

  try {
    const { db, projectId } = client;
    const [pilesSnap, recordsSnap, materialsSnap, salesSnap, inventorySnap, schedulesSnap] =
      await Promise.all([
        getDoc(doc(db, 'data', 'piles')),
        getDoc(doc(db, 'data', 'records')),
        getDoc(doc(db, 'data', 'materials')),
        getDoc(doc(db, 'data', 'sales')),
        getDoc(doc(db, 'data', 'inventory')),
        getDoc(doc(db, 'data', 'schedules')),
      ]);

    const cloudPiles: Pile[] = pilesSnap.exists() ? pilesSnap.data().data || [] : [];
    const cloudRecords: DailyRecord[] = recordsSnap.exists() ? recordsSnap.data().data || [] : [];
    const cloudMaterials: VegetableMaterial[] = materialsSnap.exists()
      ? materialsSnap.data().data || []
      : [];
    const cloudSales: CompostSale[] = salesSnap.exists() ? salesSnap.data().data || [] : [];
    const cloudInv: CompostInventory = inventorySnap.exists()
      ? inventorySnap.data().data || { bulk: 0, sifted: 0 }
      : local.compostInventory;
    const cloudSchedules: DeliverySchedule[] = schedulesSnap.exists()
      ? schedulesSnap.data().data || []
      : [];

    const mergedState: AppDataState = {
      piles: normalizePiles(mergeCollectionsByKey(cloudPiles, local.piles, 'number')),
      dailyRecords: mergeDailyRecords(cloudRecords, local.dailyRecords),
      vegetableMaterials: mergeCollectionsByKey(cloudMaterials, local.vegetableMaterials, 'id'),
      compostSales: cloudSales.length > 0 ? cloudSales : local.compostSales,
      compostInventory: {
        bulk: inventorySnap.exists() ? Number(cloudInv.bulk) || 0 : local.compostInventory.bulk,
        sifted: inventorySnap.exists() ? Number(cloudInv.sifted) || 0 : local.compostInventory.sifted,
      },
      siftedDeliverySchedules: mergeCollectionsByKey(
        cloudSchedules,
        local.siftedDeliverySchedules,
        'id'
      ),
    };

    saveLocalData(mergedState);
    localStorage.setItem(STORAGE_KEYS.lastCloudSyncAt, new Date().toISOString());
    return { state: mergedState, synced: true, projectId };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al conectar con Firestore';
    return { state: local, synced: false, error: message };
  }
}

export function subscribeToCloudSync(
  onRemoteState: (state: AppDataState, projectId: string) => void,
  onSyncError?: (message: string) => void
): () => void {
  const client = getFirestoreClient();
  if (!client) {
    return () => {};
  }

  const { db, projectId } = client;
  return onSnapshot(
    collection(db, 'data'),
    (snapshot) => {
      if (snapshot.metadata.hasPendingWrites || snapshot.empty) {
        return;
      }

      const docsMap = new Map<string, Record<string, unknown>>();
      snapshot.docs.forEach((docSnap) => {
        docsMap.set(docSnap.id, docSnap.data() as Record<string, unknown>);
      });

      const currentLocal = loadLocalData();
      const pilesDoc = docsMap.get('piles');
      const recordsDoc = docsMap.get('records');
      const materialsDoc = docsMap.get('materials');
      const salesDoc = docsMap.get('sales');
      const inventoryDoc = docsMap.get('inventory');
      const schedulesDoc = docsMap.get('schedules');

      const nextState: AppDataState = {
        piles: pilesDoc
          ? normalizePiles(Array.isArray(pilesDoc.data) ? (pilesDoc.data as Pile[]) : [])
          : currentLocal.piles,
        dailyRecords: recordsDoc
          ? Array.isArray(recordsDoc.data)
            ? (recordsDoc.data as DailyRecord[])
            : []
          : currentLocal.dailyRecords,
        vegetableMaterials: materialsDoc
          ? Array.isArray(materialsDoc.data)
            ? (materialsDoc.data as VegetableMaterial[])
            : []
          : currentLocal.vegetableMaterials,
        compostSales: salesDoc
          ? Array.isArray(salesDoc.data)
            ? (salesDoc.data as CompostSale[])
            : []
          : currentLocal.compostSales,
        compostInventory:
          inventoryDoc && inventoryDoc.data && typeof inventoryDoc.data === 'object'
            ? {
                bulk: Number((inventoryDoc.data as Partial<CompostInventory>).bulk) || 0,
                sifted: Number((inventoryDoc.data as Partial<CompostInventory>).sifted) || 0,
              }
            : currentLocal.compostInventory,
        siftedDeliverySchedules: schedulesDoc
          ? Array.isArray(schedulesDoc.data)
            ? (schedulesDoc.data as DeliverySchedule[])
            : []
          : currentLocal.siftedDeliverySchedules,
      };

      saveLocalData(nextState);
      localStorage.setItem(STORAGE_KEYS.lastCloudSyncAt, new Date().toISOString());
      onRemoteState(nextState, projectId);
    },
    (error) => {
      onSyncError?.(error instanceof Error ? error.message : 'Error de sincronización en tiempo real');
    }
  );
}

export async function verifyFirebaseConnection(): Promise<{
  ok: boolean;
  projectId?: string;
  message: string;
}> {
  const client = getFirestoreClient();
  if (!client) {
    return {
      ok: false,
      message: 'No hay configuración de Firebase activa. El sistema opera en modo local seguro.',
    };
  }

  try {
    await getDoc(doc(client.db, 'data', 'piles'));
    return {
      ok: true,
      projectId: client.projectId,
      message: `Lectura Firestore correcta en proyecto ${client.projectId}.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      projectId: client.projectId,
      message: `Error al conectar con Firestore: ${message}`,
    };
  }
}

export function buildBackupJson(state: AppDataState): string {
  const payload: BackupPayload = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    piles: state.piles,
    dailyRecords: state.dailyRecords,
    vegetableMaterials: state.vegetableMaterials,
    compostSales: state.compostSales,
    compostInventory: state.compostInventory,
    siftedDeliverySchedules: state.siftedDeliverySchedules,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): AppDataState {
  const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
  if (!parsed || !Array.isArray(parsed.piles)) {
    throw new Error('El archivo no corresponde a un respaldo válido del sistema de compost.');
  }

  return {
    piles: normalizePiles(parsed.piles || []),
    dailyRecords: Array.isArray(parsed.dailyRecords) ? parsed.dailyRecords : [],
    vegetableMaterials: Array.isArray(parsed.vegetableMaterials) ? parsed.vegetableMaterials : [],
    compostSales: Array.isArray(parsed.compostSales) ? parsed.compostSales : [],
    compostInventory: parsed.compostInventory || { bulk: 0, sifted: 0 },
    siftedDeliverySchedules: Array.isArray(parsed.siftedDeliverySchedules)
      ? parsed.siftedDeliverySchedules
      : [],
  };
}
