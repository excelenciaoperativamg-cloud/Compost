import {
  DECOMPOSITION_TABLE,
  HUMIDITY_PHASE_RANGES,
  MATERIAL_SPREAD_REDUCTION,
  MAX_PHYSICAL_CAPACITY,
  MAX_PILE_VOLUME,
  MIN_MERGE_SUGGESTION_VOLUME,
  TURNOVER_TEMP_HIGH,
  TURNOVER_TEMP_LOW,
  WEEKS_TO_DISPATCH,
  WEEKS_TO_MATURATION,
} from '../constants/compost';
import {
  DailyRecord,
  MergeSuggestion,
  MergeSuggestionPile,
  Pile,
  SmartRecommendation,
  VegetableMaterial,
} from '../types/compost';

export function formatDate(dateString: string): string {
  if (!dateString) return '—';
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateLong(dateString: string): string {
  if (!dateString) return '—';
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateDaysElapsed(assemblyDate: string): number {
  const assembly = new Date(`${assemblyDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffTime = today.getTime() - assembly.getTime();
  return Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
}

export function calculateWeeksElapsed(assemblyDate: string): number {
  return Math.max(0, Math.floor(calculateDaysElapsed(assemblyDate) / 7));
}

export function getVolumeReductionFactor(weeksElapsed: number): number {
  const week = Math.min(Math.max(0, weeksElapsed), 12);
  const entry = DECOMPOSITION_TABLE.find((e) => e.week === week);
  return entry ? entry.volume : 0.278;
}

export function calculateCurrentVolume(
  initialVolume: number,
  assemblyDateOrWeeks: string | number
): number {
  const weeks =
    typeof assemblyDateOrWeeks === 'number'
      ? assemblyDateOrWeeks
      : calculateWeeksElapsed(assemblyDateOrWeeks);
  return initialVolume * getVolumeReductionFactor(weeks);
}

export function getDecompositionPhase(weeksElapsed: number): string {
  const week = Math.min(Math.max(0, weeksElapsed), 12);
  const entry = DECOMPOSITION_TABLE.find((e) => e.week === week);
  return entry ? entry.phase : 'Compost maduro';
}

export function getPhaseDescription(weeksElapsed: number): string {
  const week = Math.min(Math.max(0, weeksElapsed), 12);
  const entry = DECOMPOSITION_TABLE.find((e) => e.week === week);
  return entry ? entry.phaseDescription : 'Compost maduro y listo para uso.';
}

export function getDecompositionPercentage(assemblyDate: string): number {
  const weeksElapsed = calculateWeeksElapsed(assemblyDate);
  const week = Math.min(Math.max(0, weeksElapsed), 12);
  const entry = DECOMPOSITION_TABLE.find((e) => e.week === week);
  return entry ? entry.reduction : 72.2;
}

export function getWeeklyReductionPercentage(assemblyDate: string): number {
  const weeksElapsed = calculateWeeksElapsed(assemblyDate);
  const week = Math.min(Math.max(0, weeksElapsed), 12);
  const entry = DECOMPOSITION_TABLE.find((e) => e.week === week);
  return entry ? entry.weeklyReduction : 0;
}

export function getMaturationPercentage(assemblyDate: string): number {
  const totalDays = WEEKS_TO_MATURATION * 7;
  const elapsed = calculateDaysElapsed(assemblyDate);
  return Math.min(100, Math.round((elapsed / totalDays) * 100));
}

export function getPileStatus(assemblyDate: string): {
  status: 'ready' | 'dispatch' | 'active';
  text: string;
} {
  const percentage = getMaturationPercentage(assemblyDate);
  const weeks = calculateWeeksElapsed(assemblyDate);
  if (percentage >= 100) {
    return { status: 'ready', text: 'Lista para usar' };
  }
  if (weeks >= WEEKS_TO_DISPATCH) {
    return { status: 'dispatch', text: 'Apta para despacho' };
  }
  return { status: 'active', text: 'En proceso' };
}

export function shouldTurnover(temperature: number): {
  should: boolean | null;
  reason: string;
} {
  if (temperature >= TURNOVER_TEMP_HIGH) {
    return {
      should: true,
      reason: `Temperatura >= ${TURNOVER_TEMP_HIGH}°C · Se debe hacer volteo`,
    };
  }
  if (temperature < TURNOVER_TEMP_LOW) {
    return {
      should: false,
      reason: `Temperatura < ${TURNOVER_TEMP_LOW}°C · No se debe hacer volteo`,
    };
  }
  return {
    should: null,
    reason: `Temperatura entre ${TURNOVER_TEMP_LOW}°C y ${TURNOVER_TEMP_HIGH}°C · Evaluación opcional`,
  };
}

export function getHumidityPhaseFromPercent(percent?: number): number | null {
  if (percent === undefined || percent === null || Number.isNaN(percent) || percent <= 0) {
    return null;
  }
  if (percent <= 25) return 1;
  if (percent <= 50) return 2;
  if (percent <= 75) return 3;
  return 4;
}

export function getHumidityPhaseFromRecord(record?: DailyRecord): number | null {
  if (!record) return null;
  const phase = Number(record.humidityPhase);
  if (phase >= 1 && phase <= 4) return phase;
  return getHumidityPhaseFromPercent(record.humidity);
}

export function formatHumidityPhase(phase: number | null): string {
  if (!phase) return '—';
  const range = HUMIDITY_PHASE_RANGES[phase];
  if (!range) return '—';
  return `Fase ${phase} (${range.min}%–${range.max}%)`;
}

export function calculateSpreadVolume(remolqueVolume: number): number {
  return remolqueVolume * MATERIAL_SPREAD_REDUCTION;
}

export function getAvailableMaterialVolume(materials: VegetableMaterial[]): number {
  return materials.reduce((total, material) => {
    if (material.status === 'disponible') {
      return total + material.spreadVolume;
    }
    if (material.status === 'parcial') {
      return total + Math.max(0, material.spreadVolume - (material.usedVolume || 0));
    }
    return total;
  }, 0);
}

export function calculateMaterialUsage(material: VegetableMaterial): {
  used: number;
  remaining: number;
  percentage: number;
} {
  const used = material.usedVolume || 0;
  const total = material.spreadVolume;
  const percentage = total > 0 ? (used / total) * 100 : 0;
  return {
    used,
    remaining: Math.max(0, total - used),
    percentage: Math.min(100, percentage),
  };
}

export function getSiteOccupancy(piles: Pile[]) {
  const current = piles.length;
  const percentage = Math.round((current / MAX_PHYSICAL_CAPACITY) * 100);
  const available = Math.max(0, MAX_PHYSICAL_CAPACITY - current);
  return {
    current,
    max: MAX_PHYSICAL_CAPACITY,
    percentage,
    available,
    isFull: current >= MAX_PHYSICAL_CAPACITY,
  };
}

export function calculateTotalVolume(piles: Pile[]): number {
  return piles.reduce(
    (sum, pile) => sum + calculateCurrentVolume(pile.initialVolume, pile.assemblyDate),
    0
  );
}

export function getLastTemperature(
  pileNumber: string,
  records: DailyRecord[]
): number | null {
  const pileRecords = records
    .filter((r) => r.pileNumber === pileNumber)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return pileRecords.length > 0 ? pileRecords[0].temperature : null;
}

export function getAverageTemperature(piles: Pile[], records: DailyRecord[]): number {
  if (piles.length === 0) return 0;
  let total = 0;
  let count = 0;

  piles.forEach((pile) => {
    const pileRecords = records.filter((r) =>
      r.pileId != null && pile.id != null ? r.pileId === pile.id : r.pileNumber === pile.number
    );
    pileRecords.forEach((r) => {
      if (typeof r.temperature === 'number' && !Number.isNaN(r.temperature)) {
        total += r.temperature;
        count += 1;
      }
    });
  });

  return count > 0 ? Math.round((total / count) * 10) / 10 : 0;
}

export function getPhasesDistribution(piles: Pile[]): Array<{ phase: string; count: number }> {
  const phases: Record<string, number> = {};
  piles.forEach((pile) => {
    const phase = getDecompositionPhase(calculateWeeksElapsed(pile.assemblyDate));
    phases[phase] = (phases[phase] || 0) + 1;
  });
  return Object.entries(phases).map(([phase, count]) => ({ phase, count }));
}

export function calculateSystemEfficiency(piles: Pile[]): number {
  if (piles.length === 0) return 0;
  let total = 0;
  piles.forEach((pile) => {
    const phase = getDecompositionPhase(calculateWeeksElapsed(pile.assemblyDate));
    if (phase === 'Fase Termófila') total += 88;
    else if (phase === 'Fase Mesófila') total += 75;
    else if (phase === 'Fase de Enfriamiento') total += 82;
    else if (phase === 'Fase de Maduración') total += 95;
    else total += 70;
  });
  return Math.round(total / piles.length);
}

export function generateSmartRecommendations(
  piles: Pile[],
  records: DailyRecord[]
): SmartRecommendation[] {
  const recommendations: SmartRecommendation[] = [];
  const avgTemp = getAverageTemperature(piles, records);

  if (avgTemp > 70) {
    recommendations.push({
      title: 'Temperatura Alta Detectada',
      description: `La temperatura promedio es de ${avgTemp}°C. Programa volteos más frecuentes para evitar sobrecalentamiento y pérdida de nitrógeno.`,
      severity: 'alert',
    });
  }

  const thermophilicCount = piles.filter(
    (p) => getDecompositionPhase(calculateWeeksElapsed(p.assemblyDate)) === 'Fase Termófila'
  ).length;
  if (thermophilicCount > 0) {
    recommendations.push({
      title: 'Optimización en Fase Termófila',
      description: `${thermophilicCount} pila(s) en fase termófila activa. Mantén control de oxígeno (>15%) y humedad en Fase 3 para maximizar la degradación.`,
      severity: 'nominal',
    });
  }

  const dispatchReady = piles.filter(
    (p) => calculateWeeksElapsed(p.assemblyDate) >= WEEKS_TO_DISPATCH
  );
  const dispatchVolume = dispatchReady.reduce(
    (sum, p) => sum + calculateCurrentVolume(p.initialVolume, p.assemblyDate),
    0
  );
  if (dispatchVolume > 0) {
    recommendations.push({
      title: 'Compost Disponible para Despacho',
      description: `${dispatchReady.length} pila(s) con 9+ semanas suman ${dispatchVolume.toFixed(1)} m³ listos para despacho a granel o cernido.`,
      severity: 'nominal',
    });
  }

  const occupancy = getSiteOccupancy(piles);
  if (occupancy.percentage >= 85) {
    recommendations.push({
      title: 'Capacidad Física Cerca del Límite',
      description: `Ocupación actual en ${occupancy.current}/${occupancy.max} pilas (${occupancy.percentage}%). Revisa sugerencias de unión o prioriza despachos.`,
      severity: 'warning',
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      title: 'Operación Nominal',
      description:
        piles.length === 0
          ? 'Registra ingresos de material vegetal o pilas existentes para iniciar el seguimiento operativo.'
          : 'Todas las pilas operan dentro de los parámetros esperados. Continúa con el registro diario de temperatura y humedad.',
      severity: 'nominal',
    });
  }

  return recommendations;
}

export function generatePileMergeSuggestions(piles: Pile[]): MergeSuggestion[] {
  const suggestions: MergeSuggestion[] = [];
  const suggestionIds = new Set<string>();
  const activePiles = piles.filter(
    (pile) => calculateCurrentVolume(pile.initialVolume, pile.assemblyDate) > 0
  );

  if (activePiles.length < 2) return suggestions;

  const targetVolume = MAX_PILE_VOLUME;
  const minRecommendedVolume = MIN_MERGE_SUGGESTION_VOLUME;
  const maxRecommendedVolume = targetVolume * 1.1;

  const pilesByPhase: Record<string, MergeSuggestionPile[]> = {};
  activePiles.forEach((pile) => {
    const age = calculateWeeksElapsed(pile.assemblyDate);
    const phase = getDecompositionPhase(age);
    const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
    const reductionPercentage = getDecompositionPercentage(pile.assemblyDate);

    if (!pilesByPhase[phase]) pilesByPhase[phase] = [];
    pilesByPhase[phase].push({
      ...pile,
      age,
      currentVolume,
      phase,
      reductionPercentage,
    });
  });

  Object.entries(pilesByPhase).forEach(([phase, phasePiles]) => {
    if (phasePiles.length < 2) return;
    phasePiles.sort((a, b) => a.currentVolume - b.currentVolume);

    for (let i = 0; i < phasePiles.length - 1; i++) {
      for (let j = i + 1; j < phasePiles.length; j++) {
        const p1 = phasePiles[i];
        const p2 = phasePiles[j];
        const combinedVolume = p1.currentVolume + p2.currentVolume;
        if (combinedVolume >= minRecommendedVolume && combinedVolume <= maxRecommendedVolume) {
          const targetGap = Math.abs(targetVolume - combinedVolume);
          const volumeMissing = Math.max(0, targetVolume - combinedVolume);
          const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);
          const id = `merge_2_${p1.number}_${p2.number}`;
          suggestions.push({
            id,
            type: '2_piles',
            piles: [p1, p2],
            combinedVolume,
            spaceSaved: volumeMissing,
            efficiency,
            phase,
            targetGap,
            benefit:
              combinedVolume <= targetVolume
                ? `Acerca la pila al objetivo de ${targetVolume} m³ (faltan ${volumeMissing.toFixed(1)} m³)`
                : `Supera levemente el objetivo (+${(combinedVolume - targetVolume).toFixed(1)} m³)`,
            priority: targetGap <= targetVolume * 0.1 ? 'high' : targetGap <= targetVolume * 0.2 ? 'medium' : 'low',
            description: `Unir Pila ${p1.number} + Pila ${p2.number}`,
          });
          suggestionIds.add(id);
        }
      }
    }

    if (phasePiles.length >= 3) {
      for (let i = 0; i < phasePiles.length - 2; i++) {
        for (let j = i + 1; j < phasePiles.length - 1; j++) {
          for (let k = j + 1; k < phasePiles.length; k++) {
            const p1 = phasePiles[i];
            const p2 = phasePiles[j];
            const p3 = phasePiles[k];
            const combinedVolume = p1.currentVolume + p2.currentVolume + p3.currentVolume;
            if (combinedVolume >= minRecommendedVolume && combinedVolume <= maxRecommendedVolume) {
              const targetGap = Math.abs(targetVolume - combinedVolume);
              const volumeMissing = Math.max(0, targetVolume - combinedVolume);
              const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);
              const id = `merge_3_${p1.number}_${p2.number}_${p3.number}`;
              suggestions.push({
                id,
                type: '3_piles',
                piles: [p1, p2, p3],
                combinedVolume,
                spaceSaved: volumeMissing,
                efficiency,
                phase,
                targetGap,
                benefit:
                  combinedVolume <= targetVolume
                    ? `Acerca la pila al objetivo de ${targetVolume} m³ (faltan ${volumeMissing.toFixed(1)} m³)`
                    : `Supera levemente el objetivo (+${(combinedVolume - targetVolume).toFixed(1)} m³)`,
                priority: targetGap <= targetVolume * 0.1 ? 'high' : targetGap <= targetVolume * 0.2 ? 'medium' : 'low',
                description: `Unir Pila ${p1.number} + Pila ${p2.number} + Pila ${p3.number}`,
              });
              suggestionIds.add(id);
            }
          }
        }
      }
    }
  });

  const oldPiles: MergeSuggestionPile[] = activePiles
    .map((pile) => {
      const age = calculateWeeksElapsed(pile.assemblyDate);
      return {
        ...pile,
        age,
        currentVolume: calculateCurrentVolume(pile.initialVolume, pile.assemblyDate),
        phase: getDecompositionPhase(age),
        reductionPercentage: getDecompositionPercentage(pile.assemblyDate),
      };
    })
    .filter((pile) => pile.age >= WEEKS_TO_DISPATCH && pile.currentVolume > 0)
    .sort((a, b) => a.currentVolume - b.currentVolume);

  if (oldPiles.length >= 2) {
    for (let i = 0; i < oldPiles.length - 1; i++) {
      for (let j = i + 1; j < oldPiles.length; j++) {
        const p1 = oldPiles[i];
        const p2 = oldPiles[j];
        const combinedVolume = p1.currentVolume + p2.currentVolume;
        const id = `merge_old_2_${p1.number}_${p2.number}`;
        if (suggestionIds.has(id)) continue;
        if (combinedVolume < minRecommendedVolume || combinedVolume > maxRecommendedVolume) continue;

        const targetGap = Math.abs(targetVolume - combinedVolume);
        const volumeMissing = Math.max(0, targetVolume - combinedVolume);
        const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);
        suggestions.push({
          id,
          type: '2_piles',
          piles: [p1, p2],
          combinedVolume,
          spaceSaved: volumeMissing,
          efficiency,
          phase: `Pilas antiguas (>= ${WEEKS_TO_DISPATCH} semanas)`,
          targetGap,
          benefit: `Remonte sugerido: unir pilas antiguas para acercarse a ${targetVolume} m³`,
          priority: targetGap <= targetVolume * 0.1 ? 'high' : 'medium',
          description: `Remonte antiguo: Pila ${p1.number} + Pila ${p2.number}`,
        });
        suggestionIds.add(id);
      }
    }
  }

  const allPiles: MergeSuggestionPile[] = activePiles.map((pile) => {
    const age = calculateWeeksElapsed(pile.assemblyDate);
    return {
      ...pile,
      age,
      currentVolume: calculateCurrentVolume(pile.initialVolume, pile.assemblyDate),
      phase: getDecompositionPhase(age),
      reductionPercentage: getDecompositionPercentage(pile.assemblyDate),
    };
  });

  for (let i = 0; i < allPiles.length - 1; i++) {
    for (let j = i + 1; j < allPiles.length; j++) {
      const p1 = allPiles[i];
      const p2 = allPiles[j];
      const combinedVolume = p1.currentVolume + p2.currentVolume;
      const id = `merge_fallback_2_${p1.number}_${p2.number}`;
      if (suggestionIds.has(id)) continue;
      if (combinedVolume < MIN_MERGE_SUGGESTION_VOLUME || combinedVolume > targetVolume * 1.2) continue;

      const targetGap = Math.abs(targetVolume - combinedVolume);
      const volumeMissing = Math.max(0, targetVolume - combinedVolume);
      const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);
      suggestions.push({
        id,
        type: '2_piles',
        piles: [p1, p2],
        combinedVolume,
        spaceSaved: volumeMissing,
        efficiency,
        phase: `Unión por mínimo de ${MIN_MERGE_SUGGESTION_VOLUME} m³`,
        targetGap,
        benefit: `Cumple mínimo (${MIN_MERGE_SUGGESTION_VOLUME} m³) hacia objetivo de ${targetVolume} m³`,
        priority: targetGap <= targetVolume * 0.1 ? 'high' : 'medium',
        description: `Unión mínima: Pila ${p1.number} + Pila ${p2.number}`,
      });
      suggestionIds.add(id);
    }
  }

  const priorityOrder = { high: 3, medium: 2, low: 1 };
  suggestions.sort((a, b) => {
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    }
    return a.targetGap - b.targetGap;
  });

  return suggestions.slice(0, 8);
}

export function generateAutoPileNumber(piles: Pile[]): string {
  const existingNumbers = new Set(piles.map((p) => p.number));
  let counter = 1;
  let candidate = '';
  do {
    candidate = `AUTO-${String(counter).padStart(3, '0')}`;
    counter += 1;
  } while (existingNumbers.has(candidate));
  return candidate;
}

export function getNextPileId(piles: Pile[]): number {
  const maxId = piles.reduce((max, p) => (typeof p.id === 'number' && p.id > max ? p.id : max), 0);
  return maxId + 1;
}

export function generateMaterialId(materials: VegetableMaterial[]): string {
  const existingIds = new Set(materials.map((m) => m.id));
  let counter = 1;
  let candidate = '';
  do {
    candidate = `MAT-${String(counter).padStart(3, '0')}`;
    counter += 1;
  } while (existingIds.has(candidate));
  return candidate;
}

export function generateScheduleId(): string {
  return 'SCH-' + Math.random().toString(36).slice(2, 8).toUpperCase();
}

export function generateSaleId(): string {
  return 'SALE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
}

export function getISOWeekNumber(date: Date): number {
  const dt = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  let day = dt.getUTCDay();
  if (day === 0) day = 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function getColombiaHolidays(year: number): Record<string, string> {
  const holidays: Record<string, string> = {};
  const toISO = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const add = (date: Date, name: string) => {
    holidays[toISO(date)] = name;
  };
  const toDate = (m: number, d: number) => new Date(year, m - 1, d);
  const moveToMonday = (date: Date) => {
    const w = date.getDay();
    if (w === 1) return date;
    const n = (8 - w) % 7;
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
  };
  const easterSunday = (y: number) => {
    const a = y % 19;
    const b = Math.floor(y / 100);
    const c = y % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = 1 + ((h + l - 7 * m + 114) % 31);
    return new Date(y, month - 1, day);
  };
  const addDays = (base: Date, days: number) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d;
  };

  const easter = easterSunday(year);

  add(toDate(1, 1), 'Año Nuevo');
  add(toDate(5, 1), 'Día del Trabajo');
  add(toDate(7, 20), 'Independencia de Colombia');
  add(toDate(8, 7), 'Batalla de Boyacá');
  add(toDate(12, 8), 'Inmaculada Concepción');
  add(toDate(12, 25), 'Navidad');

  add(moveToMonday(toDate(1, 6)), 'Reyes Magos');
  add(moveToMonday(toDate(3, 19)), 'San José');
  add(moveToMonday(toDate(6, 29)), 'San Pedro y San Pablo');
  add(moveToMonday(toDate(8, 15)), 'Asunción de la Virgen');
  add(moveToMonday(toDate(10, 12)), 'Día de la Raza');
  add(moveToMonday(toDate(11, 1)), 'Todos los Santos');
  add(moveToMonday(toDate(11, 11)), 'Independencia de Cartagena');

  add(addDays(easter, -3), 'Jueves Santo');
  add(addDays(easter, -2), 'Viernes Santo');

  add(moveToMonday(addDays(easter, 43)), 'Ascensión del Señor');
  add(moveToMonday(addDays(easter, 64)), 'Corpus Christi');
  add(moveToMonday(addDays(easter, 71)), 'Sagrado Corazón');

  return holidays;
}

export function addDaysToISO(dateString: string, days: number): string {
  const d = new Date(`${dateString}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
