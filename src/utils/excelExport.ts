import * as XLSX from 'xlsx';
import { COMPOST_DENSITY_KG_PER_M3, MAX_PHYSICAL_CAPACITY } from '../constants/compost';
import {
  CompostInventory,
  CompostSale,
  DailyRecord,
  DeliverySchedule,
  Pile,
  VegetableMaterial,
} from '../types/compost';
import {
  calculateCurrentVolume,
  calculateMaterialUsage,
  calculateTotalVolume,
  calculateWeeksElapsed,
  formatHumidityPhase,
  getDecompositionPhase,
  getHumidityPhaseFromRecord,
  getMaturationPercentage,
  getPileStatus,
  getTodayISO,
  shouldTurnover,
} from './compostMath';

export interface CompostExportParams {
  piles: Pile[];
  dailyRecords: DailyRecord[];
  vegetableMaterials: VegetableMaterial[];
  compostSales: CompostSale[];
  compostInventory: CompostInventory;
  schedules: DeliverySchedule[];
}

export interface SheetDefinition {
  name: string;
  headers: string[];
  rows: Array<Record<string, string | number>>;
}

export function buildCompostSheetsData(params: CompostExportParams): SheetDefinition[] {
  const {
    piles,
    dailyRecords,
    vegetableMaterials,
    compostSales,
    compostInventory,
    schedules,
  } = params;

  const totalVol = calculateTotalVolume(piles);

  const summaryRows: Array<Record<string, string | number>> = [
    { Indicador: 'Fecha de exportación', Valor: getTodayISO() },
    { Indicador: 'Pilas activas', Valor: `${piles.length} / ${MAX_PHYSICAL_CAPACITY}` },
    { Indicador: 'Volumen total en pilas (m³)', Valor: Number(totalVol.toFixed(2)) },
    {
      Indicador: 'Peso referencial en pilas (kg)',
      Valor: Math.round(totalVol * COMPOST_DENSITY_KG_PER_M3),
    },
    {
      Indicador: 'Inventario granel disponible (m³)',
      Valor: Number(compostInventory.bulk.toFixed(2)),
    },
    {
      Indicador: 'Inventario cernido disponible (m³)',
      Valor: Number(compostInventory.sifted.toFixed(2)),
    },
    { Indicador: 'Ingresos de material vegetal', Valor: vegetableMaterials.length },
    { Indicador: 'Registros diarios de control', Valor: dailyRecords.length },
    { Indicador: 'Movimientos de despacho/cernido', Valor: compostSales.length },
    { Indicador: 'Entregas programadas en agenda', Valor: schedules.length },
  ];

  const pileRows: Array<Record<string, string | number>> = [...piles]
    .sort((a, b) => a.number.localeCompare(b.number, 'es', { numeric: true }))
    .map((p) => {
      const weeks = calculateWeeksElapsed(p.assemblyDate);
      const currentVol = calculateCurrentVolume(p.initialVolume, p.assemblyDate);
      const status = getPileStatus(p.assemblyDate);
      return {
        Pila: p.number,
        'Fecha Armado': p.assemblyDate,
        'Fecha Proyectada': p.projectedDate,
        Semanas: weeks,
        Estado: status.text,
        Fase: getDecompositionPhase(weeks),
        'Vol. Inicial (m³)': Number(p.initialVolume.toFixed(2)),
        'Vol. Actual (m³)': Number(currentVol.toFixed(2)),
        'Maduración (%)': getMaturationPercentage(p.assemblyDate),
        Parcial: p.isPartial ? 'Sí' : 'No',
        'Faltante (m³)': Number((p.neededVolume || 0).toFixed(2)),
        Observaciones: p.observations || '',
      };
    });

  const recordRows: Array<Record<string, string | number>> = [...dailyRecords]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((r) => {
      const rec = shouldTurnover(r.temperature);
      return {
        Pila: r.pileNumber,
        Fecha: r.date,
        'Temperatura (°C)': Number(r.temperature.toFixed(1)),
        'Oxígeno (%)': r.oxygen !== undefined ? Number(r.oxygen.toFixed(1)) : '',
        Humedad: formatHumidityPhase(getHumidityPhaseFromRecord(r)),
        'Bacterias (L)': r.probioBalance ? Number(r.probioBalance.toFixed(1)) : 0,
        Volteo: r.turnover === 'si' ? 'Sí' : 'No',
        Recomendación: rec.reason,
        Observaciones: r.observations || '',
      };
    });

  const materialRows: Array<Record<string, string | number>> = [...vegetableMaterials]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((m) => {
      const usage = calculateMaterialUsage(m);
      return {
        ID: m.id,
        Fecha: m.date,
        'Origen / Sede': m.origin,
        'Remolque (m³)': Number(m.remolqueVolume.toFixed(2)),
        'Desbrozado (m³)': Number(m.spreadVolume.toFixed(2)),
        'Usado (m³)': Number(usage.used.toFixed(2)),
        'Disponible (m³)': Number(usage.remaining.toFixed(2)),
        'Uso (%)': Number(usage.percentage.toFixed(1)),
        Estado: m.status,
        Observaciones: m.observations || '',
      };
    });

  const saleRows: Array<Record<string, string | number>> = [...compostSales]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((s) => {
      const vol = s.type === 'sifting' ? s.inputVolume || 0 : s.volume || 0;
      const tipoMovimiento =
        s.type === 'despacho'
          ? 'Despacho'
          : s.type === 'sifting'
            ? 'Cernido'
            : 'Ajuste / Eliminación';
      const tipoCompost =
        s.type === 'sifting'
          ? 'Granel -> Cernido'
          : s.compostType === 'bulk' || s.compostType === 'granel'
            ? 'Granel'
            : s.compostType === 'sifted' || s.compostType === 'cernido'
              ? 'Cernido'
              : '—';
      return {
        ID: s.id,
        Fecha: s.date,
        'Tipo Movimiento': tipoMovimiento,
        'Tipo Compost': tipoCompost,
        'Volumen (m³)': Number(vol.toFixed(2)),
        'Peso Est. (kg)': Math.round(vol * COMPOST_DENSITY_KG_PER_M3),
        Cliente: s.customerName || '—',
        Contacto: s.customerContact || '',
        'Motivo / Observaciones': [s.reason, s.observations].filter(Boolean).join(' · '),
      };
    });

  const scheduleRows: Array<Record<string, string | number>> = [...schedules]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((sc) => ({
      ID: sc.id,
      Fecha: sc.date,
      Cliente: sc.customer,
      Contacto: sc.contact || '',
      Estado: sc.status === 'completado' ? 'Completado' : 'Programado',
      'Planeado (m³)': Number(sc.plannedVolume.toFixed(2)),
      'Entregado (m³)': Number(sc.deliveredVolume.toFixed(2)),
      'Pendiente (m³)': Number(sc.remainingVolume.toFixed(2)),
      Notas: sc.notes || '',
    }));

  return [
    { name: 'Resumen', headers: ['Indicador', 'Valor'], rows: summaryRows },
    {
      name: 'Pilas',
      headers: [
        'Pila',
        'Fecha Armado',
        'Fecha Proyectada',
        'Semanas',
        'Estado',
        'Fase',
        'Vol. Inicial (m³)',
        'Vol. Actual (m³)',
        'Maduración (%)',
        'Parcial',
        'Faltante (m³)',
        'Observaciones',
      ],
      rows: pileRows,
    },
    {
      name: 'Registros Diarios',
      headers: [
        'Pila',
        'Fecha',
        'Temperatura (°C)',
        'Oxígeno (%)',
        'Humedad',
        'Bacterias (L)',
        'Volteo',
        'Recomendación',
        'Observaciones',
      ],
      rows: recordRows,
    },
    {
      name: 'Material Vegetal',
      headers: [
        'ID',
        'Fecha',
        'Origen / Sede',
        'Remolque (m³)',
        'Desbrozado (m³)',
        'Usado (m³)',
        'Disponible (m³)',
        'Uso (%)',
        'Estado',
        'Observaciones',
      ],
      rows: materialRows,
    },
    {
      name: 'Despachos',
      headers: [
        'ID',
        'Fecha',
        'Tipo Movimiento',
        'Tipo Compost',
        'Volumen (m³)',
        'Peso Est. (kg)',
        'Cliente',
        'Contacto',
        'Motivo / Observaciones',
      ],
      rows: saleRows,
    },
    {
      name: 'Agenda Entregas',
      headers: [
        'ID',
        'Fecha',
        'Cliente',
        'Contacto',
        'Estado',
        'Planeado (m³)',
        'Entregado (m³)',
        'Pendiente (m³)',
        'Notas',
      ],
      rows: scheduleRows,
    },
  ];
}

function autoFitColumns(rows: Array<Record<string, unknown>>): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = row[key];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(48, Math.max(12, maxLen + 3)) };
  });
}

function buildWorkbook(params: CompostExportParams): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const sheets = buildCompostSheetsData(params);

  for (const sheet of sheets) {
    const data =
      sheet.rows.length > 0
        ? sheet.rows
        : [Object.fromEntries(sheet.headers.map((header) => [header, '']))];
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = autoFitColumns(data);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name);
  }

  return wb;
}

export function buildCompostExcelArrayBuffer(params: CompostExportParams): ArrayBuffer {
  const wb = buildWorkbook(params);
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

export function exportCompostExcel(params: CompostExportParams): string {
  const wb = buildWorkbook(params);
  const filename = `compost-datos-${getTodayISO()}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
