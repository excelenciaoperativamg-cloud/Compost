export type SectionKey =
  | 'overview'
  | 'piles'
  | 'materials'
  | 'dispatch'
  | 'agenda'
  | 'reports';

export interface Pile {
  id: number;
  number: string;
  assemblyDate: string;
  projectedDate: string;
  initialVolume: number;
  createdAt: string;
  updatedAt?: string;
  isAutoCreated?: boolean;
  isExisting?: boolean;
  isPartial?: boolean;
  neededVolume?: number;
  existingWeeks?: number;
  observations?: string;
  mergedFrom?: string[];
  mergeType?: '2_piles' | '3_piles';
  mergeDate?: string;
}

export interface DailyRecord {
  pileId?: number;
  pileNumber: string;
  date: string;
  temperature: number;
  oxygen?: number;
  humidity?: number;
  humidityPhase?: number;
  probioBalance?: number;
  turnover: 'si' | 'no';
  observations?: string;
  createdAt: string;
  updatedAt?: string;
}

export type MaterialStatus = 'disponible' | 'parcial' | 'usado';

export interface VegetableMaterial {
  id: string;
  origin: string;
  date: string;
  remolqueVolume: number;
  spreadVolume: number;
  status: MaterialStatus;
  usedVolume: number;
  observations?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CompostSale {
  id: string;
  type: 'despacho' | 'sifting' | 'elimination';
  compostType?: 'granel' | 'cernido' | 'bulk' | 'sifted';
  volume?: number;
  inputVolume?: number;
  outputVolume?: number;
  wasteVolume?: number;
  price?: number;
  totalValue?: number;
  customerName?: string;
  customerContact?: string;
  reason?: string;
  date: string;
  observations?: string;
  createdAt?: string;
  timestamp?: string;
}

export interface CompostInventory {
  bulk: number;
  sifted: number;
}

export interface PartialDelivery {
  id: string;
  date: string;
  volume: number;
  notes?: string;
}

export interface DeliverySchedule {
  id: string;
  customer: string;
  contact?: string;
  date: string;
  plannedVolume: number;
  deliveredVolume: number;
  remainingVolume: number;
  notes?: string;
  status: 'programado' | 'completado';
  partials?: PartialDelivery[];
  createdAt: string;
  updatedAt: string;
}

export interface DecompositionEntry {
  week: number;
  volume: number;
  reduction: number;
  weeklyReduction: number;
  phase: string;
  phaseDescription: string;
}

export interface MergeSuggestionPile extends Pile {
  age: number;
  currentVolume: number;
  phase: string;
  reductionPercentage: number;
}

export interface MergeSuggestion {
  id: string;
  type: '2_piles' | '3_piles';
  piles: MergeSuggestionPile[];
  combinedVolume: number;
  spaceSaved: number;
  efficiency: number;
  phase: string;
  targetGap: number;
  benefit: string;
  priority: 'high' | 'medium' | 'low';
  description: string;
}

export interface SmartRecommendation {
  title: string;
  description: string;
  severity: 'nominal' | 'warning' | 'alert';
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export type SyncState = 'local' | 'syncing' | 'connected' | 'error';

export interface BackupPayload {
  version: string;
  exportedAt: string;
  piles: Pile[];
  dailyRecords: DailyRecord[];
  vegetableMaterials: VegetableMaterial[];
  compostSales: CompostSale[];
  compostInventory: CompostInventory;
  siftedDeliverySchedules: DeliverySchedule[];
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'warning' | 'error' | 'info';
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}
