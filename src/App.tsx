import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  MAX_PHYSICAL_CAPACITY,
  MAX_PILE_VOLUME,
  WEEKS_TO_DISPATCH,
  WEEKS_TO_MATURATION,
} from './constants/compost';
import {
  CompostInventory,
  CompostSale,
  ConfirmDialogState,
  DailyRecord,
  DeliverySchedule,
  MergeSuggestion,
  Pile,
  SectionKey,
  SyncState,
  ToastMessage,
  VegetableMaterial,
} from './types/compost';
import {
  addDaysToISO,
  calculateCurrentVolume,
  calculateSpreadVolume,
  calculateWeeksElapsed,
  generateAutoPileNumber,
  generateMaterialId,
  generateSaleId,
  generateScheduleId,
  getDecompositionPhase,
  getNextPileId,
  getSiteOccupancy,
  getTodayISO,
  getVolumeReductionFactor,
} from './utils/compostMath';
import {
  buildBackupJson,
  loadDataWithSync,
  loadLocalData,
  parseBackupJson,
  saveDataWithSync,
  subscribeToCloudSync,
} from './utils/storage';
import {
  generateCompostSalesPdf,
  generateFilteredPdfReport,
  generateFullSystemPdfReport,
  ReportFilterOptions,
} from './utils/pdfReports';
import { exportCompostExcel } from './utils/excelExport';
import {
  getWorkspaceAccessToken,
  googleWorkspaceLogout,
  googleWorkspaceSignIn,
  initWorkspaceAuth,
} from './utils/googleWorkspaceAuth';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  DriveFileSummary,
  inspectDriveTarget,
  syncGoogleSheetInFolder,
  uploadExcelToDriveFolder,
  WorkspaceAuthExpiredError,
} from './utils/googleDriveSheets';
import {
  ConfirmDialog,
  HeaderBar,
  Sidebar,
  ToastContainer,
} from './components/LayoutShell';
import { OverviewSection } from './components/OverviewSection';
import { PilesSection } from './components/PilesSection';
import { MaterialsSection } from './components/MaterialsSection';
import { DispatchSection } from './components/DispatchSection';
import { AgendaSection } from './components/AgendaSection';
import { ReportsBackupSection } from './components/ReportsBackupSection';
import { DexterAssistant } from './components/DexterAssistant';
import {
  CompostInventoryModal,
  CompostSaleModal,
  DailyRecordModal,
  ExistingPileModal,
  MaterialFormModal,
  PartialDeliveryModal,
  ReportFiltersModal,
  ScheduleDeliveryModal,
  SiftingModal,
} from './components/OperationalModals';
import {
  MaterialDetailModal,
  MergeSuggestionsModal,
  PileDetailModal,
} from './components/DetailModals';

export default function App() {
  const initialLocal = loadLocalData();

  const [piles, setPiles] = useState<Pile[]>(initialLocal.piles);
  const [dailyRecords, setDailyRecords] = useState<DailyRecord[]>(initialLocal.dailyRecords);
  const [vegetableMaterials, setVegetableMaterials] = useState<VegetableMaterial[]>(
    initialLocal.vegetableMaterials
  );
  const [compostSales, setCompostSales] = useState<CompostSale[]>(initialLocal.compostSales);
  const [compostInventory, setCompostInventory] = useState<CompostInventory>(() => {
    if (
      initialLocal.compostInventory.bulk === 0 &&
      initialLocal.compostSales.length === 0 &&
      initialLocal.piles.length > 0
    ) {
      const matureVol = initialLocal.piles
        .filter((p) => calculateWeeksElapsed(p.assemblyDate) >= WEEKS_TO_DISPATCH)
        .reduce((sum, p) => sum + calculateCurrentVolume(p.initialVolume, p.assemblyDate), 0);
      return { bulk: matureVol, sifted: initialLocal.compostInventory.sifted };
    }
    return initialLocal.compostInventory;
  });
  const [schedules, setSchedules] = useState<DeliverySchedule[]>(
    initialLocal.siftedDeliverySchedules
  );

  const [activeSection, setActiveSection] = useState<SectionKey>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [cloudProjectId, setCloudProjectId] = useState<string | undefined>(undefined);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  // Modal states
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [dailyRecordModalOpen, setDailyRecordModalOpen] = useState(false);
  const [existingPileModalOpen, setExistingPileModalOpen] = useState(false);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [reportFiltersOpen, setReportFiltersOpen] = useState(false);
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [siftingModalOpen, setSiftingModalOpen] = useState(false);
  const [inventoryModalOpen, setInventoryModalOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [partialSchedule, setPartialSchedule] = useState<DeliverySchedule | null>(null);
  const [selectedPileNumber, setSelectedPileNumber] = useState<string | null>(null);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(null);

  // Google Workspace (Drive & Sheets) state — access token kept in memory only
  const [workspaceUser, setWorkspaceUser] = useState<User | null>(null);
  const [workspaceNeedsAuth, setWorkspaceNeedsAuth] = useState<boolean>(true);
  const [workspaceBusy, setWorkspaceBusy] = useState<boolean>(false);
  const [driveFolderId, setDriveFolderId] = useState<string>(DEFAULT_DRIVE_FOLDER_ID);
  const [lastSavedExcel, setLastSavedExcel] = useState<DriveFileSummary | null>(null);
  const [lastSavedSheet, setLastSavedSheet] = useState<DriveFileSummary | null>(null);
  const [syncRevision, setSyncRevision] = useState(0);

  const addToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'info') => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    []
  );

  const persistState = useCallback(
    async (next: {
      piles?: Pile[];
      dailyRecords?: DailyRecord[];
      vegetableMaterials?: VegetableMaterial[];
      compostSales?: CompostSale[];
      compostInventory?: CompostInventory;
      siftedDeliverySchedules?: DeliverySchedule[];
    }) => {
      const fullState = {
        piles: next.piles ?? piles,
        dailyRecords: next.dailyRecords ?? dailyRecords,
        vegetableMaterials: next.vegetableMaterials ?? vegetableMaterials,
        compostSales: next.compostSales ?? compostSales,
        compostInventory: next.compostInventory ?? compostInventory,
        siftedDeliverySchedules: next.siftedDeliverySchedules ?? schedules,
      };
      const res = await saveDataWithSync(fullState);
      if (res.synced) {
        setSyncState('connected');
      } else if (res.error) {
        setSyncState('error');
      }
    },
    [piles, dailyRecords, vegetableMaterials, compostSales, compostInventory, schedules]
  );

  useEffect(() => {
    let mounted = true;
    loadDataWithSync().then((res) => {
      if (!mounted) return;
      if (res.synced) {
        setPiles(res.state.piles);
        setDailyRecords(res.state.dailyRecords);
        setVegetableMaterials(res.state.vegetableMaterials);
        setCompostSales(res.state.compostSales);
        setCompostInventory(res.state.compostInventory);
        setSchedules(res.state.siftedDeliverySchedules);
        setCloudProjectId(res.projectId);
        setSyncState('connected');
      } else if (res.error) {
        setSyncState('error');
      } else {
        setCloudProjectId(undefined);
        setSyncState('local');
      }
    });

    const unsubscribeRemote = subscribeToCloudSync(
      (remoteState, projectId) => {
        if (!mounted) return;
        setPiles(remoteState.piles);
        setDailyRecords(remoteState.dailyRecords);
        setVegetableMaterials(remoteState.vegetableMaterials);
        setCompostSales(remoteState.compostSales);
        setCompostInventory(remoteState.compostInventory);
        setSchedules(remoteState.siftedDeliverySchedules);
        setCloudProjectId(projectId);
        setSyncState('connected');
      },
      () => {
        if (!mounted) return;
        setSyncState('error');
      }
    );

    return () => {
      mounted = false;
      unsubscribeRemote();
    };
  }, [syncRevision]);

  useEffect(() => {
    const unsubscribe = initWorkspaceAuth(
      (user) => {
        setWorkspaceUser(user);
        setWorkspaceNeedsAuth(false);
      },
      (user) => {
        setWorkspaceUser(user);
        setWorkspaceNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const syncNow = async () => {
    setSyncState('syncing');
    const loaded = await loadDataWithSync();
    if (!loaded.synced) {
      if (loaded.error) {
        setSyncState('error');
        addToast('Error de sincronización', loaded.error, 'error');
      } else {
        setCloudProjectId(undefined);
        setSyncState('local');
        addToast(
          'Modo local activo',
          'Configura Firebase en Informes y Respaldo o mediante variables VITE_FIREBASE_*.',
          'info'
        );
      }
      return;
    }

    setPiles(loaded.state.piles);
    setDailyRecords(loaded.state.dailyRecords);
    setVegetableMaterials(loaded.state.vegetableMaterials);
    setCompostSales(loaded.state.compostSales);
    setCompostInventory(loaded.state.compostInventory);
    setSchedules(loaded.state.siftedDeliverySchedules);
    setCloudProjectId(loaded.projectId);

    const saved = await saveDataWithSync(loaded.state);
    if (saved.synced) {
      setSyncState('connected');
      addToast(
        'Sincronización completada',
        `Datos sincronizados con Firebase Firestore (${loaded.projectId || 'nube'}).`,
        'success'
      );
    } else if (saved.error) {
      setSyncState('error');
      addToast('Error de sincronización', saved.error, 'error');
    }
  };

  /* 1. Ingreso Material Vegetal + Distribución automática */
  const handleRegisterMaterial = (data: {
    origin: string;
    date: string;
    remolqueVolume: number;
    observations: string;
  }) => {
    const spreadVolume = calculateSpreadVolume(data.remolqueVolume);
    const newMaterial: VegetableMaterial = {
      id: generateMaterialId(vegetableMaterials),
      origin: data.origin,
      date: data.date,
      remolqueVolume: data.remolqueVolume,
      spreadVolume,
      status: 'disponible',
      usedVolume: 0,
      observations: data.observations,
      createdAt: new Date().toISOString(),
    };

    const nextPiles = piles.map((p) => ({ ...p }));
    const nextRecords = [...dailyRecords];
    let remaining = spreadVolume;
    const completedNames: string[] = [];
    const createdNames: string[] = [];
    let partialCreated: string | null = null;

    // 1. Completar pilas parciales existentes
    const partialIndices = nextPiles
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => p.isPartial && (p.neededVolume || 0) > 0)
      .sort((a, b) => (a.p.neededVolume || 0) - (b.p.neededVolume || 0));

    for (const { idx } of partialIndices) {
      if (remaining <= 0) break;
      const target = nextPiles[idx];
      const needed = target.neededVolume || 0;
      const toFill = Math.min(remaining, needed);
      target.initialVolume += toFill;
      target.neededVolume = Math.max(0, needed - toFill);
      if (target.neededVolume <= 0) {
        target.isPartial = false;
        completedNames.push(target.number);
      }
      newMaterial.usedVolume += toFill;
      remaining -= toFill;
    }

    // 2. Crear pilas completas de 180 m³ mientras alcance y haya capacidad física (< 22)
    while (remaining >= MAX_PILE_VOLUME && nextPiles.length < MAX_PHYSICAL_CAPACITY) {
      const pileNumber = generateAutoPileNumber(nextPiles);
      const assemblyDate = getTodayISO();
      const projectedDate = addDaysToISO(assemblyDate, WEEKS_TO_MATURATION * 7);
      const pileId = getNextPileId(nextPiles);
      const autoPile: Pile = {
        id: pileId,
        number: pileNumber,
        assemblyDate,
        projectedDate,
        initialVolume: MAX_PILE_VOLUME,
        createdAt: new Date().toISOString(),
        isAutoCreated: true,
        isPartial: false,
      };
      nextPiles.push(autoPile);
      createdNames.push(pileNumber);
      newMaterial.usedVolume += MAX_PILE_VOLUME;
      remaining -= MAX_PILE_VOLUME;

      nextRecords.push({
        pileId,
        pileNumber,
        date: assemblyDate,
        temperature: 45.0,
        turnover: 'no',
        observations: 'Registro inicial - Pila creada automáticamente con material vegetal',
        createdAt: new Date().toISOString(),
      });
    }

    // 3. Crear pila parcial con el remanente si hay capacidad física
    if (remaining > 0 && nextPiles.length < MAX_PHYSICAL_CAPACITY) {
      const pileNumber = generateAutoPileNumber(nextPiles);
      const assemblyDate = getTodayISO();
      const projectedDate = addDaysToISO(assemblyDate, WEEKS_TO_MATURATION * 7);
      const pileId = getNextPileId(nextPiles);
      const neededVolume = MAX_PILE_VOLUME - remaining;

      nextPiles.push({
        id: pileId,
        number: pileNumber,
        assemblyDate,
        projectedDate,
        initialVolume: remaining,
        createdAt: new Date().toISOString(),
        isAutoCreated: true,
        isPartial: true,
        neededVolume,
      });
      nextRecords.push({
        pileId,
        pileNumber,
        date: assemblyDate,
        temperature: 45.0,
        turnover: 'no',
        observations: `Pila parcial creada automáticamente - Volumen: ${remaining.toFixed(1)} m³ (Faltan ${neededVolume.toFixed(1)} m³)`,
        createdAt: new Date().toISOString(),
      });
      partialCreated = `${pileNumber} (${remaining.toFixed(1)} m³)`;
      newMaterial.usedVolume += remaining;
      remaining = 0;
    }

    if (newMaterial.usedVolume >= newMaterial.spreadVolume) {
      newMaterial.status = 'usado';
    } else if (newMaterial.usedVolume > 0) {
      newMaterial.status = 'parcial';
    }

    const nextMaterials = [...vegetableMaterials, newMaterial];
    setPiles(nextPiles);
    setDailyRecords(nextRecords);
    setVegetableMaterials(nextMaterials);
    void persistState({
      piles: nextPiles,
      dailyRecords: nextRecords,
      vegetableMaterials: nextMaterials,
    });

    const summaryParts: string[] = [
      `Origen: ${data.origin} · Desbrozado: ${spreadVolume.toFixed(1)} m³`,
    ];
    if (completedNames.length > 0) {
      summaryParts.push(`Completadas: ${completedNames.join(', ')}`);
    }
    if (createdNames.length > 0) {
      summaryParts.push(`Pilas nuevas (${MAX_PILE_VOLUME} m³): ${createdNames.join(', ')}`);
    }
    if (partialCreated) {
      summaryParts.push(`Pila parcial: ${partialCreated}`);
    }
    if (getSiteOccupancy(nextPiles).isFull && remaining > 0) {
      summaryParts.push('Compostera al 100% de capacidad física (22 pilas).');
    }

    addToast(`Material ${newMaterial.id} registrado`, summaryParts.join('\n'), 'success');
    setActiveSection('materials');
  };

  /* 2. Registro Diario */
  const handleRegisterDailyRecord = (
    record: Omit<DailyRecord, 'createdAt' | 'updatedAt'>,
    isUpdate: boolean
  ) => {
    const now = new Date().toISOString();
    let nextRecords: DailyRecord[];
    if (isUpdate) {
      nextRecords = dailyRecords.map((r) =>
        r.pileNumber === record.pileNumber && r.date === record.date
          ? { ...r, ...record, updatedAt: now }
          : r
      );
    } else {
      nextRecords = [...dailyRecords, { ...record, createdAt: now }];
    }
    setDailyRecords(nextRecords);
    void persistState({ dailyRecords: nextRecords });
    addToast(
      `Registro ${isUpdate ? 'actualizado' : 'guardado'}`,
      `Pila ${record.pileNumber} · ${record.temperature.toFixed(1)}°C`,
      'success'
    );
  };

  /* 3. Pila Existente */
  const handleRegisterExistingPile = (data: {
    pileNumber: string;
    currentVolume: number;
    weeks: number;
    assemblyDate: string;
    temperature: number;
    oxygen: number;
    humidity: number;
    observations: string;
  }) => {
    const projectedDate = addDaysToISO(data.assemblyDate, WEEKS_TO_MATURATION * 7);
    const factor = getVolumeReductionFactor(data.weeks);
    const initialVolume = data.currentVolume / factor;
    const id = getNextPileId(piles);

    const newPile: Pile = {
      id,
      number: data.pileNumber,
      assemblyDate: data.assemblyDate,
      projectedDate,
      initialVolume,
      createdAt: new Date().toISOString(),
      isAutoCreated: false,
      isExisting: true,
      existingWeeks: data.weeks,
      observations: data.observations,
      isPartial: data.weeks < 12 && data.currentVolume < MAX_PILE_VOLUME,
      neededVolume:
        data.weeks < 12 && data.currentVolume < MAX_PILE_VOLUME
          ? Math.max(0, MAX_PILE_VOLUME - data.currentVolume)
          : 0,
    };

    const initialRecord: DailyRecord = {
      pileId: id,
      pileNumber: data.pileNumber,
      date: data.assemblyDate,
      temperature: data.temperature,
      oxygen: data.oxygen,
      humidity: data.humidity,
      probioBalance: 0,
      turnover: 'no',
      observations: `Pila existente registrada (${data.weeks} sem., ${getDecompositionPhase(data.weeks)})`,
      createdAt: new Date().toISOString(),
    };

    const nextPiles = [...piles, newPile];
    const nextRecords = [...dailyRecords, initialRecord];
    let nextInventory = compostInventory;
    if (data.weeks >= WEEKS_TO_DISPATCH) {
      nextInventory = {
        ...compostInventory,
        bulk: compostInventory.bulk + data.currentVolume,
      };
    }

    setPiles(nextPiles);
    setDailyRecords(nextRecords);
    setCompostInventory(nextInventory);
    void persistState({
      piles: nextPiles,
      dailyRecords: nextRecords,
      compostInventory: nextInventory,
    });

    addToast(
      `Pila existente ${data.pileNumber} registrada`,
      `Vol. actual: ${data.currentVolume.toFixed(1)} m³ · ${getDecompositionPhase(data.weeks)}`,
      'success'
    );
    setActiveSection('piles');
  };

  /* 4. Eliminar Pila */
  const handleRequestDeletePile = (pileNumber: string) => {
    const pile = piles.find((p) => p.number === pileNumber);
    if (!pile) return;
    setConfirmDialog({
      title: `Eliminar pila ${pileNumber}`,
      message:
        'Se eliminarán también todos los registros diarios asociados a esta pila. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar pila',
      destructive: true,
      onConfirm: () => {
        const nextPiles = piles.filter((p) => p.number !== pileNumber);
        const nextRecords = dailyRecords.filter((r) => r.pileNumber !== pileNumber);
        const removedMatureVol =
          calculateWeeksElapsed(pile.assemblyDate) >= WEEKS_TO_DISPATCH
            ? calculateCurrentVolume(pile.initialVolume, pile.assemblyDate)
            : 0;
        const nextInventory =
          removedMatureVol > 0
            ? {
                ...compostInventory,
                bulk: Math.max(0, compostInventory.bulk - removedMatureVol),
              }
            : compostInventory;

        setPiles(nextPiles);
        setDailyRecords(nextRecords);
        setCompostInventory(nextInventory);
        setSelectedPileNumber(null);
        void persistState({
          piles: nextPiles,
          dailyRecords: nextRecords,
          compostInventory: nextInventory,
        });
        addToast('Pila eliminada', `La pila ${pileNumber} fue eliminada del sistema.`, 'info');
      },
    });
  };

  /* 5. Eliminar Material */
  const handleRequestDeleteMaterial = (id: string) => {
    setConfirmDialog({
      title: `Eliminar material ${id}`,
      message: 'Esta acción eliminará el registro de ingreso vegetal seleccionado.',
      confirmLabel: 'Eliminar',
      destructive: true,
      onConfirm: () => {
        const nextMaterials = vegetableMaterials.filter((m) => m.id !== id);
        setVegetableMaterials(nextMaterials);
        setSelectedMaterialId(null);
        void persistState({ vegetableMaterials: nextMaterials });
        addToast('Material eliminado', `Registro ${id} eliminado.`, 'info');
      },
    });
  };

  /* 6. Uniones (Manual y Sugerida) */
  const executeMerge = (pilesToMerge: Pile[], modeLabel: string) => {
    const combinedVolume = pilesToMerge.reduce(
      (sum, p) => sum + calculateCurrentVolume(p.initialVolume, p.assemblyDate),
      0
    );
    const oldest = pilesToMerge.reduce(
      (prev, curr) =>
        new Date(curr.assemblyDate) < new Date(prev.assemblyDate) ? curr : prev,
      pilesToMerge[0]
    );
    const sortedNumbers = pilesToMerge
      .map((p) => p.number)
      .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    const newNumber = sortedNumbers.join('-');
    const id = getNextPileId(piles);

    const mergedPile: Pile = {
      id,
      number: newNumber,
      assemblyDate: oldest.assemblyDate,
      projectedDate: oldest.projectedDate,
      initialVolume: combinedVolume,
      createdAt: new Date().toISOString(),
      isAutoCreated: false,
      mergedFrom: pilesToMerge.map((p) => p.number),
      mergeType: pilesToMerge.length === 2 ? '2_piles' : '3_piles',
      mergeDate: new Date().toISOString(),
    };

    const originalSet = new Set(pilesToMerge.map((p) => p.number));
    const nextPiles = [...piles.filter((p) => !originalSet.has(p.number)), mergedPile];
    const nextRecords: DailyRecord[] = [
      ...dailyRecords,
      {
        pileId: id,
        pileNumber: newNumber,
        date: getTodayISO(),
        temperature: 45.0,
        turnover: 'no',
        observations: `Pila creada por ${modeLabel}: ${sortedNumbers.join(', ')}. Volumen combinado: ${combinedVolume.toFixed(1)} m³`,
        createdAt: new Date().toISOString(),
      },
    ];

    setPiles(nextPiles);
    setDailyRecords(nextRecords);
    setMergeModalOpen(false);
    void persistState({ piles: nextPiles, dailyRecords: nextRecords });

    addToast(
      `Unión exitosa · Pila ${newNumber}`,
      `Volumen combinado: ${combinedVolume.toFixed(1)} m³ · Espacios liberados: ${pilesToMerge.length - 1}`,
      'success'
    );
  };

  const handleManualMerge = (selectedNumbers: string[]) => {
    const pilesToMerge = piles.filter((p) => selectedNumbers.includes(p.number));
    if (pilesToMerge.length < 2) return;
    const combinedVolume = pilesToMerge.reduce(
      (sum, p) => sum + calculateCurrentVolume(p.initialVolume, p.assemblyDate),
      0
    );
    setConfirmDialog({
      title: `Confirmar unión manual (${pilesToMerge.length} pilas)`,
      message: `Se unirán las pilas ${selectedNumbers.join(', ')} en una sola pila (${combinedVolume.toFixed(1)} m³), liberando ${pilesToMerge.length - 1} espacio(s) físico(s). Esta acción no se puede deshacer.`,
      confirmLabel: 'Unir pilas',
      onConfirm: () => executeMerge(pilesToMerge, 'unión manual'),
    });
  };

  const handleSuggestedMerge = (suggestion: MergeSuggestion) => {
    const pilesToMerge = piles.filter((p) =>
      suggestion.piles.some((sp) => sp.number === p.number)
    );
    if (pilesToMerge.length < 2) return;
    setConfirmDialog({
      title: `Confirmar ${suggestion.description}`,
      message: `Volumen combinado: ${suggestion.combinedVolume.toFixed(1)} m³ · Fase: ${suggestion.phase}. Se liberarán ${pilesToMerge.length - 1} espacio(s) físico(s).`,
      confirmLabel: 'Unir pilas',
      onConfirm: () => executeMerge(pilesToMerge, 'unión optimizada'),
    });
  };

  /* 7. Despachos, Cernido e Inventario */
  const handleRegisterSale = (data: {
    compostType: 'granel' | 'cernido';
    volume: number;
    customerName: string;
    customerContact: string;
    date: string;
    observations: string;
  }) => {
    const saleRecord: CompostSale = {
      id: generateSaleId(),
      type: 'despacho',
      compostType: data.compostType,
      volume: data.volume,
      price: 0,
      totalValue: 0,
      customerName: data.customerName,
      customerContact: data.customerContact,
      date: data.date,
      observations: data.observations,
      createdAt: new Date().toISOString(),
    };

    const nextInventory: CompostInventory = {
      bulk:
        data.compostType === 'granel'
          ? Math.max(0, compostInventory.bulk - data.volume)
          : compostInventory.bulk,
      sifted:
        data.compostType === 'cernido'
          ? Math.max(0, compostInventory.sifted - data.volume)
          : compostInventory.sifted,
    };

    const nextSales = [...compostSales, saleRecord];
    setCompostSales(nextSales);
    setCompostInventory(nextInventory);
    void persistState({ compostSales: nextSales, compostInventory: nextInventory });
    addToast(
      'Despacho registrado',
      `${data.volume.toFixed(1)} m³ (${data.compostType}) para ${data.customerName}`,
      'success'
    );
  };

  const handleProcessSifting = (data: {
    volume: number;
    date: string;
    observations: string;
  }) => {
    const siftingRecord: CompostSale = {
      id: Date.now().toString(),
      date: data.date,
      inputVolume: data.volume,
      outputVolume: data.volume,
      wasteVolume: 0,
      observations: data.observations,
      type: 'sifting',
      createdAt: new Date().toISOString(),
    };

    const nextInventory: CompostInventory = {
      bulk: Math.max(0, compostInventory.bulk - data.volume),
      sifted: compostInventory.sifted + data.volume,
    };
    const nextSales = [...compostSales, siftingRecord];
    setCompostSales(nextSales);
    setCompostInventory(nextInventory);
    void persistState({ compostSales: nextSales, compostInventory: nextInventory });
    addToast(
      'Cernido procesado',
      `${data.volume.toFixed(1)} m³ convertidos de granel a cernido.`,
      'success'
    );
  };

  const handleEliminateInventory = (data: {
    type: 'bulk' | 'sifted';
    volume: number;
    reason: string;
    observations: string;
  }) => {
    const nextInventory: CompostInventory = {
      bulk:
        data.type === 'bulk'
          ? Math.max(0, compostInventory.bulk - data.volume)
          : compostInventory.bulk,
      sifted:
        data.type === 'sifted'
          ? Math.max(0, compostInventory.sifted - data.volume)
          : compostInventory.sifted,
    };
    const record: CompostSale = {
      id: generateSaleId(),
      date: getTodayISO(),
      type: 'elimination',
      compostType: data.type,
      volume: data.volume,
      reason: data.reason,
      observations: data.observations,
      timestamp: new Date().toISOString(),
    };
    const nextSales = [...compostSales, record];
    setCompostSales(nextSales);
    setCompostInventory(nextInventory);
    void persistState({ compostSales: nextSales, compostInventory: nextInventory });
    addToast(
      'Ajuste de inventario aplicado',
      `Se descontaron ${data.volume.toFixed(1)} m³ de ${data.type === 'bulk' ? 'granel' : 'cernido'}.`,
      'info'
    );
  };

  const handleClearSalesHistory = () => {
    setConfirmDialog({
      title: 'Borrar historial de despachos',
      message: 'Se eliminarán todos los registros del historial de despachos (no altera el inventario actual).',
      confirmLabel: 'Borrar historial',
      destructive: true,
      onConfirm: () => {
        setCompostSales([]);
        void persistState({ compostSales: [] });
        addToast('Historial eliminado', 'Los movimientos de despacho fueron limpiados.', 'info');
      },
    });
  };

  /* 8. Agenda de Entregas */
  const handleRegisterSchedule = (data: {
    customer: string;
    contact: string;
    date: string;
    plannedVolume: number;
    notes: string;
  }) => {
    const now = new Date().toISOString();
    const newSchedule: DeliverySchedule = {
      id: generateScheduleId(),
      customer: data.customer,
      contact: data.contact,
      date: data.date,
      plannedVolume: data.plannedVolume,
      deliveredVolume: 0,
      remainingVolume: data.plannedVolume,
      notes: data.notes,
      status: 'programado',
      createdAt: now,
      updatedAt: now,
    };
    const nextSchedules = [...schedules, newSchedule];
    setSchedules(nextSchedules);
    void persistState({ siftedDeliverySchedules: nextSchedules });
    addToast(
      'Entrega programada',
      `${data.customer} · ${data.plannedVolume.toFixed(1)} m³ para ${data.date}`,
      'success'
    );
  };

  const handlePartialDelivery = (
    scheduleId: string,
    data: { date: string; volume: number; notes: string }
  ) => {
    const nextInventory: CompostInventory = {
      ...compostInventory,
      sifted: Math.max(0, compostInventory.sifted - data.volume),
    };
    const nextSchedules = schedules.map((s) => {
      if (s.id !== scheduleId) return s;
      const delivered = s.deliveredVolume + data.volume;
      const remaining = Math.max(0, s.plannedVolume - delivered);
      return {
        ...s,
        deliveredVolume: delivered,
        remainingVolume: remaining,
        status: remaining <= 0 ? ('completado' as const) : ('programado' as const),
        partials: [
          ...(s.partials || []),
          { id: Date.now().toString(), date: data.date, volume: data.volume, notes: data.notes },
        ],
        updatedAt: new Date().toISOString(),
      };
    });

    setCompostInventory(nextInventory);
    setSchedules(nextSchedules);
    void persistState({
      compostInventory: nextInventory,
      siftedDeliverySchedules: nextSchedules,
    });
    addToast(
      'Entrega parcial registrada',
      `${data.volume.toFixed(1)} m³ descontados de compost cernido.`,
      'success'
    );
  };

  const handleDeleteSchedule = (id: string) => {
    setConfirmDialog({
      title: 'Eliminar programación',
      message: '¿Deseas eliminar esta entrega programada de la agenda?',
      confirmLabel: 'Eliminar',
      destructive: true,
      onConfirm: () => {
        const nextSchedules = schedules.filter((s) => s.id !== id);
        setSchedules(nextSchedules);
        void persistState({ siftedDeliverySchedules: nextSchedules });
        addToast('Programación eliminada', undefined, 'info');
      },
    });
  };

  /* 9. Respaldo JSON & PDF */
  const handleExportBackup = () => {
    const json = buildBackupJson({
      piles,
      dailyRecords,
      vegetableMaterials,
      compostSales,
      compostInventory,
      siftedDeliverySchedules: schedules,
    });
    const filename = `compost-respaldo-${getTodayISO()}.json`;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Respaldo exportado', `Archivo ${filename} descargado.`, 'success');
  };

  const handleExportExcel = () => {
    try {
      const filename = exportCompostExcel({
        piles,
        dailyRecords,
        vegetableMaterials,
        compostSales,
        compostInventory,
        schedules,
      });
      addToast('Excel exportado', `Archivo ${filename} descargado.`, 'success');
    } catch (err) {
      addToast(
        'Error al exportar Excel',
        err instanceof Error ? err.message : 'No se pudo generar el archivo Excel.',
        'error'
      );
    }
  };

  const handleWorkspaceSignIn = async () => {
    setWorkspaceBusy(true);
    try {
      const result = await googleWorkspaceSignIn();
      if (result) {
        setWorkspaceUser(result.user);
        setWorkspaceNeedsAuth(false);
        addToast(
          'Google conectado',
          `Sesión iniciada como ${result.user.email || 'usuario de Google'}.`,
          'success'
        );
      }
    } catch (err) {
      addToast(
        'No se pudo iniciar sesión con Google',
        err instanceof Error ? err.message : 'Verifica los permisos de ventana emergente.',
        'error'
      );
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handleWorkspaceSignOut = async () => {
    await googleWorkspaceLogout();
    setWorkspaceUser(null);
    setWorkspaceNeedsAuth(true);
    addToast('Sesión de Google cerrada', undefined, 'info');
  };

  const handleRequestDriveSave = async (mode: 'excel' | 'sheets') => {
    if (!getWorkspaceAccessToken()) {
      setWorkspaceNeedsAuth(true);
      addToast(
        'Inicia sesión con Google',
        'Usa el botón "Sign in with Google" en esta sección para autorizar el guardado en Drive.',
        'warning'
      );
      return;
    }

    setWorkspaceBusy(true);
    try {
      const inspection = await inspectDriveTarget(driveFolderId, mode);
      const exportPayload = {
        piles,
        dailyRecords,
        vegetableMaterials,
        compostSales,
        compostInventory,
        schedules,
      };
      const isUpdate = Boolean(inspection.existingFile);
      const actionLabel = isUpdate ? 'Actualizar / sobrescribir' : 'Crear nuevo archivo';
      const typeLabel = mode === 'sheets' ? 'hoja de Google Sheets' : 'archivo Excel (.xlsx)';

      setConfirmDialog({
        title: `${actionLabel} en Google Drive`,
        message: `Se va a ${isUpdate ? 'actualizar el archivo existente' : 'crear'} "${inspection.targetName}" (${typeLabel}) dentro de la carpeta "${inspection.folder.name}" (${inspection.folder.id}) con ${piles.length} pilas, ${dailyRecords.length} registros diarios, ${vegetableMaterials.length} ingresos, ${compostSales.length} despachos y ${schedules.length} entregas.`,
        confirmLabel: isUpdate ? 'Confirmar actualización' : 'Confirmar y guardar',
        onConfirm: () => {
          void (async () => {
            setWorkspaceBusy(true);
            try {
              const saved =
                mode === 'sheets'
                  ? await syncGoogleSheetInFolder(
                      exportPayload,
                      inspection.folder.id,
                      inspection.existingFile?.id,
                      inspection.targetName
                    )
                  : await uploadExcelToDriveFolder(
                      exportPayload,
                      inspection.folder.id,
                      inspection.existingFile?.id,
                      inspection.targetName
                    );

              if (mode === 'sheets') {
                setLastSavedSheet(saved);
              } else {
                setLastSavedExcel(saved);
              }

              addToast(
                mode === 'sheets' ? 'Google Sheet guardado en Drive' : 'Excel guardado en Drive',
                `${saved.name} en carpeta ${inspection.folder.name}.`,
                'success'
              );
            } catch (err) {
              if (err instanceof WorkspaceAuthExpiredError) {
                setWorkspaceNeedsAuth(true);
              }
              addToast(
                'Error al guardar en Google Drive',
                err instanceof Error ? err.message : 'No se pudo completar la operación.',
                'error'
              );
            } finally {
              setWorkspaceBusy(false);
            }
          })();
        },
      });
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) {
        setWorkspaceNeedsAuth(true);
      }
      addToast(
        'Error al verificar carpeta de Drive',
        err instanceof Error ? err.message : 'Verifica el ID de carpeta y tus permisos.',
        'error'
      );
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handleImportBackupFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseBackupJson(String(reader.result || ''));
        setPiles(parsed.piles);
        setDailyRecords(parsed.dailyRecords);
        setVegetableMaterials(parsed.vegetableMaterials);
        setCompostSales(parsed.compostSales);
        setCompostInventory(parsed.compostInventory);
        setSchedules(parsed.siftedDeliverySchedules);
        void persistState(parsed);
        addToast(
          'Respaldo restaurado',
          `${parsed.piles.length} pilas y ${parsed.vegetableMaterials.length} ingresos importados.`,
          'success'
        );
      } catch (err) {
        addToast(
          'Error al importar respaldo',
          err instanceof Error ? err.message : 'Archivo JSON inválido.',
          'error'
        );
      }
    };
    reader.readAsText(file);
  };

  const handleGenerateFilteredReport = (options: ReportFilterOptions) => {
    try {
      const fileName = generateFilteredPdfReport(options, vegetableMaterials);
      addToast('Informe PDF generado', fileName, 'success');
    } catch (err) {
      addToast(
        'Error al generar PDF',
        err instanceof Error ? err.message : 'No se pudo generar el informe.',
        'error'
      );
    }
  };

  const handleGenerateFullPdf = () => {
    try {
      const fileName = generateFullSystemPdfReport(piles, vegetableMaterials, dailyRecords);
      addToast('Informe completo generado', fileName, 'success');
    } catch (err) {
      addToast(
        'Error al generar PDF',
        err instanceof Error ? err.message : 'No se pudo generar el informe.',
        'error'
      );
    }
  };

  const handleGenerateSalesPdf = (start: string, end: string, customer: string) => {
    try {
      const fileName = generateCompostSalesPdf(
        compostSales,
        compostInventory,
        start,
        end,
        customer
      );
      addToast('PDF de despachos generado', fileName, 'success');
    } catch (err) {
      addToast(
        'Error al generar PDF',
        err instanceof Error ? err.message : 'No se pudo generar el informe.',
        'error'
      );
    }
  };

  const selectedPile = selectedPileNumber
    ? piles.find((p) => p.number === selectedPileNumber) || null
    : null;
  const selectedMaterial = selectedMaterialId
    ? vegetableMaterials.find((m) => m.id === selectedMaterialId) || null
    : null;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        syncState={syncState}
        projectId={cloudProjectId}
        driveConnected={!workspaceNeedsAuth && Boolean(workspaceUser)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <HeaderBar
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenMaterialForm={() => setMaterialModalOpen(true)}
          onOpenDailyRecordForm={() => {
            if (piles.length === 0) {
              addToast(
                'Sin pilas registradas',
                'Primero registra material vegetal o una pila existente.',
                'warning'
              );
              return;
            }
            setDailyRecordModalOpen(true);
          }}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewSection
              piles={piles}
              dailyRecords={dailyRecords}
              vegetableMaterials={vegetableMaterials}
              onNavigate={setActiveSection}
              onOpenExistingPile={() => setExistingPileModalOpen(true)}
              onOpenMergeSuggestions={() => setMergeModalOpen(true)}
              onOpenReportFilters={() => setReportFiltersOpen(true)}
            />
          )}

          {activeSection === 'piles' && (
            <PilesSection
              piles={piles}
              dailyRecords={dailyRecords}
              onSelectPile={(num) => setSelectedPileNumber(num)}
              onOpenExistingPile={() => setExistingPileModalOpen(true)}
              onOpenMergeSuggestions={() => setMergeModalOpen(true)}
              onOpenMaterialForm={() => setMaterialModalOpen(true)}
            />
          )}

          {activeSection === 'materials' && (
            <MaterialsSection
              materials={vegetableMaterials}
              piles={piles}
              onSelectMaterial={(id) => setSelectedMaterialId(id)}
              onOpenMaterialForm={() => setMaterialModalOpen(true)}
            />
          )}

          {activeSection === 'dispatch' && (
            <DispatchSection
              sales={compostSales}
              inventory={compostInventory}
              onOpenSaleModal={() => setSaleModalOpen(true)}
              onOpenSiftingModal={() => setSiftingModalOpen(true)}
              onOpenInventoryModal={() => setInventoryModalOpen(true)}
              onGenerateSalesPdf={handleGenerateSalesPdf}
              onClearHistory={handleClearSalesHistory}
            />
          )}

          {activeSection === 'agenda' && (
            <AgendaSection
              schedules={schedules}
              onOpenScheduleModal={() => setScheduleModalOpen(true)}
              onOpenPartialDeliveryModal={(s) => setPartialSchedule(s)}
              onDeleteSchedule={handleDeleteSchedule}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsBackupSection
              onOpenReportFilters={() => setReportFiltersOpen(true)}
              onGenerateFullPdf={handleGenerateFullPdf}
              onExportExcel={handleExportExcel}
              onExportBackup={handleExportBackup}
              onImportBackupFile={handleImportBackupFile}
              onSyncNow={syncNow}
              onFirebaseConfigChanged={() => setSyncRevision((r) => r + 1)}
              syncState={syncState}
              workspaceUser={workspaceUser}
              workspaceNeedsAuth={workspaceNeedsAuth}
              workspaceBusy={workspaceBusy}
              driveFolderId={driveFolderId}
              onChangeDriveFolderId={setDriveFolderId}
              onWorkspaceSignIn={handleWorkspaceSignIn}
              onWorkspaceSignOut={handleWorkspaceSignOut}
              onSaveExcelToDrive={() => handleRequestDriveSave('excel')}
              onSaveSheetsToDrive={() => handleRequestDriveSave('sheets')}
              lastSavedExcel={lastSavedExcel}
              lastSavedSheet={lastSavedSheet}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>Sistema de Gestión de Compost · Analista MTTO</span>
          <span>Listo para despliegue en Vercel</span>
        </footer>
      </div>

      {/* Asistente DEXTER */}
      <DexterAssistant
        piles={piles}
        materials={vegetableMaterials}
        records={dailyRecords}
      />

      {/* Modales operativos */}
      <MaterialFormModal
        open={materialModalOpen}
        onClose={() => setMaterialModalOpen(false)}
        onSubmit={handleRegisterMaterial}
      />

      <DailyRecordModal
        open={dailyRecordModalOpen}
        piles={piles}
        existingRecords={dailyRecords}
        onClose={() => setDailyRecordModalOpen(false)}
        onSubmit={handleRegisterDailyRecord}
      />

      <ExistingPileModal
        open={existingPileModalOpen}
        existingPiles={piles}
        onClose={() => setExistingPileModalOpen(false)}
        onSubmit={handleRegisterExistingPile}
      />

      <CompostSaleModal
        open={saleModalOpen}
        inventory={compostInventory}
        onClose={() => setSaleModalOpen(false)}
        onSubmit={handleRegisterSale}
      />

      <SiftingModal
        open={siftingModalOpen}
        bulkAvailable={compostInventory.bulk}
        onClose={() => setSiftingModalOpen(false)}
        onSubmit={handleProcessSifting}
      />

      <CompostInventoryModal
        open={inventoryModalOpen}
        inventory={compostInventory}
        sales={compostSales}
        onClose={() => setInventoryModalOpen(false)}
        onEliminate={handleEliminateInventory}
      />

      <ScheduleDeliveryModal
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        onSubmit={handleRegisterSchedule}
      />

      <PartialDeliveryModal
        schedule={partialSchedule}
        siftedAvailable={compostInventory.sifted}
        onClose={() => setPartialSchedule(null)}
        onSubmit={handlePartialDelivery}
      />

      <ReportFiltersModal
        open={reportFiltersOpen}
        onClose={() => setReportFiltersOpen(false)}
        onGenerate={handleGenerateFilteredReport}
      />

      {/* Modales de detalle y unión */}
      <PileDetailModal
        pile={selectedPile}
        records={dailyRecords}
        onClose={() => setSelectedPileNumber(null)}
        onDeletePile={handleRequestDeletePile}
      />

      <MaterialDetailModal
        material={selectedMaterial}
        onClose={() => setSelectedMaterialId(null)}
        onDeleteMaterial={handleRequestDeleteMaterial}
      />

      <MergeSuggestionsModal
        open={mergeModalOpen}
        piles={piles}
        onClose={() => setMergeModalOpen(false)}
        onExecuteManualMerge={handleManualMerge}
        onExecuteSuggestedMerge={handleSuggestedMerge}
      />

      <ConfirmDialog dialog={confirmDialog} onCancel={() => setConfirmDialog(null)} />
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
