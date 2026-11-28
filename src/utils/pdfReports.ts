import { jsPDF } from 'jspdf';
import Chart, { ChartConfiguration } from 'chart.js/auto';
import { COMPOST_DENSITY_KG_PER_M3 } from '../constants/compost';
import {
  CompostInventory,
  CompostSale,
  DailyRecord,
  Pile,
  VegetableMaterial,
} from '../types/compost';
import {
  calculateCurrentVolume,
  calculateMaterialUsage,
  calculateTotalVolume,
  calculateWeeksElapsed,
  formatDateLong,
  getAvailableMaterialVolume,
  getDecompositionPhase,
} from './compostMath';

export type FilteredReportType =
  | 'remolques_por_finca'
  | 'volumen_por_finca'
  | 'remolques_por_fecha'
  | 'volumen_por_fecha'
  | 'resumen_general'
  | 'analisis_completo';

export type ReportPeriod =
  | 'ultima_semana'
  | 'ultimo_mes'
  | 'ultimos_3_meses'
  | 'ultimo_ano'
  | 'personalizado';

export interface ReportFilterOptions {
  reportType: FilteredReportType;
  selectedFinca: string;
  fechaInicio: string;
  fechaFin: string;
  periodo: ReportPeriod;
  incluirGraficos: boolean;
  incluirDetalles: boolean;
}

function convertVolumeM3ToKg(volumeM3: number): number {
  return volumeM3 * COMPOST_DENSITY_KG_PER_M3;
}

export function calculatePeriodDates(
  periodo: ReportPeriod,
  fechaInicio: string,
  fechaFin: string
): { start: Date; end: Date } {
  if (periodo === 'personalizado' && fechaInicio && fechaFin) {
    return {
      start: new Date(`${fechaInicio}T00:00:00`),
      end: new Date(`${fechaFin}T23:59:59`),
    };
  }
  const end = new Date();
  const start = new Date();
  switch (periodo) {
    case 'ultima_semana':
      start.setDate(end.getDate() - 7);
      break;
    case 'ultimo_mes':
      start.setMonth(end.getMonth() - 1);
      break;
    case 'ultimos_3_meses':
      start.setMonth(end.getMonth() - 3);
      break;
    case 'ultimo_ano':
      start.setFullYear(end.getFullYear() - 1);
      break;
    default:
      start.setMonth(end.getMonth() - 1);
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function renderChartToDataUrl(
  key: 'origin' | 'month' | 'totalVolume' | 'recent',
  materials: VegetableMaterial[]
): string | null {
  if (materials.length === 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let config: ChartConfiguration | null = null;

  if (key === 'origin') {
    const originData: Record<string, number> = {};
    materials.forEach((m) => {
      originData[m.origin] = (originData[m.origin] || 0) + m.spreadVolume;
    });
    const labels = Object.keys(originData);
    if (labels.length === 0) return null;
    config = {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: labels.map((l) => originData[l]),
            backgroundColor: ['#16a34a', '#2563eb', '#d97706', '#7c3aed', '#dc2626', '#0891b2'],
          },
        ],
      },
      options: { responsive: false, animation: false },
    };
  } else if (key === 'month') {
    const monthData: Record<string, { name: string; total: number }> = {};
    materials.forEach((m) => {
      const date = new Date(`${m.date}T00:00:00`);
      const mKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const name = date.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
      if (!monthData[mKey]) monthData[mKey] = { name, total: 0 };
      monthData[mKey].total += m.spreadVolume;
    });
    const keys = Object.keys(monthData).sort();
    if (keys.length === 0) return null;
    config = {
      type: 'bar',
      data: {
        labels: keys.map((k) => monthData[k].name),
        datasets: [
          {
            label: 'Volumen (m³)',
            data: keys.map((k) => monthData[k].total),
            backgroundColor: '#2563eb',
          },
        ],
      },
      options: { responsive: false, animation: false },
    };
  } else if (key === 'totalVolume') {
    const originData: Record<string, number> = {};
    materials.forEach((m) => {
      originData[m.origin] = (originData[m.origin] || 0) + m.spreadVolume;
    });
    const labels = Object.keys(originData);
    if (labels.length === 0) return null;
    config = {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Volumen Total (m³)',
            data: labels.map((l) => originData[l]),
            backgroundColor: '#16a34a',
          },
        ],
      },
      options: { responsive: false, animation: false },
    };
  } else if (key === 'recent') {
    const recent = [...materials]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10)
      .reverse();
    if (recent.length === 0) return null;
    config = {
      type: 'line',
      data: {
        labels: recent.map((m) => m.date),
        datasets: [
          {
            label: 'Ingresos recientes (m³)',
            data: recent.map((m) => m.spreadVolume),
            borderColor: '#d97706',
            backgroundColor: 'rgba(217, 119, 6, 0.15)',
            fill: true,
          },
        ],
      },
      options: { responsive: false, animation: false },
    };
  }

  if (!config) return null;
  const chart = new Chart(ctx, config);
  chart.update('none');
  const dataUrl = chart.toBase64Image();
  chart.destroy();
  return dataUrl;
}

function addChartsPage(doc: jsPDF, materials: VegetableMaterial[], includeCharts: boolean): void {
  if (!includeCharts || materials.length === 0) return;

  const charts: Array<{ key: 'origin' | 'month' | 'totalVolume' | 'recent'; title: string }> = [
    { key: 'origin', title: 'Material por Sede' },
    { key: 'month', title: 'Volumen por Mes' },
    { key: 'totalVolume', title: 'Volumen Total por Sede' },
    { key: 'recent', title: 'Ingresos Recientes' },
  ];

  const slots = [
    { x: 15, y: 22 },
    { x: 150, y: 22 },
    { x: 15, y: 112 },
    { x: 150, y: 112 },
  ];

  const rendered = charts
    .map((c) => ({ ...c, img: renderChartToDataUrl(c.key, materials) }))
    .filter((c): c is typeof c & { img: string } => Boolean(c.img));

  if (rendered.length === 0) return;

  rendered.forEach((chart, idx) => {
    const slotIdx = idx % 4;
    if (slotIdx === 0) {
      doc.addPage();
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('GRÁFICAS DEL INFORME', 15, 14);
    }
    const slot = slots[slotIdx];
    doc.setFontSize(9);
    doc.text(chart.title, slot.x, slot.y);
    doc.addImage(chart.img, 'PNG', slot.x, slot.y + 4, 125, 72);
  });
}

function applyPdfFooter(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    doc.text('Sistema de Gestión de Compost · MG Consultores S.A.S', pageWidth / 2, pageHeight - 5, {
      align: 'center',
    });
  }
}

export function generateFilteredPdfReport(
  options: ReportFilterOptions,
  materials: VegetableMaterial[]
): string {
  const { start, end } = calculatePeriodDates(
    options.periodo,
    options.fechaInicio,
    options.fechaFin
  );

  const filtered = materials.filter((m) => {
    const d = new Date(`${m.date}T00:00:00`);
    const inDate = d >= start && d <= end;
    const inFinca =
      !options.reportType.includes('finca') ||
      !options.selectedFinca ||
      m.origin === options.selectedFinca;
    return inDate && inFinca;
  });

  const doc = new jsPDF('l', 'mm', 'a4');
  const titles: Record<FilteredReportType, string> = {
    remolques_por_finca: 'INFORME DE REMOLQUES POR FINCA',
    volumen_por_finca: 'INFORME DE VOLUMEN POR FINCA',
    remolques_por_fecha: 'INFORME DE REMOLQUES POR FECHA',
    volumen_por_fecha: 'INFORME DE VOLUMEN POR FECHA',
    resumen_general: 'RESUMEN GENERAL DEL SISTEMA',
    analisis_completo: 'ANÁLISIS COMPLETO DEL SISTEMA',
  };

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(titles[options.reportType], 20, 24);
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Período: ${start.toLocaleDateString('es-ES')} - ${end.toLocaleDateString('es-ES')}`, 20, 32);
  doc.text(`Generado: ${new Date().toLocaleString('es-ES')}`, 20, 38);

  let y = 50;

  if (
    options.reportType === 'remolques_por_finca' ||
    options.reportType === 'volumen_por_finca'
  ) {
    const stats: Record<
      string,
      { remolques: number; volumenTotal: number; volumenDesbrozado: number }
    > = {};
    filtered.forEach((m) => {
      if (!stats[m.origin]) {
        stats[m.origin] = { remolques: 0, volumenTotal: 0, volumenDesbrozado: 0 };
      }
      stats[m.origin].remolques += 1;
      stats[m.origin].volumenTotal += m.remolqueVolume;
      stats[m.origin].volumenDesbrozado += m.spreadVolume;
    });

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('RESUMEN POR FINCA', 20, y);
    y += 10;

    Object.entries(stats).forEach(([finca, s]) => {
      if (y > 180) {
        doc.addPage();
        y = 24;
      }
      doc.setFontSize(10);
      doc.text(`${finca}`, 20, y);
      doc.text(`Remolques: ${s.remolques}`, 80, y);
      doc.text(`Vol. Remolque: ${s.volumenTotal.toFixed(1)} m³`, 125, y);
      doc.text(
        `Desbrozado: ${s.volumenDesbrozado.toFixed(1)} m³ (${convertVolumeM3ToKg(s.volumenTotal).toFixed(0)} kg ref.)`,
        185,
        y
      );
      y += 8;
    });
  } else if (
    options.reportType === 'remolques_por_fecha' ||
    options.reportType === 'volumen_por_fecha'
  ) {
    const stats: Record<
      string,
      { remolques: number; volumenTotal: number; volumenDesbrozado: number }
    > = {};
    filtered.forEach((m) => {
      if (!stats[m.date]) {
        stats[m.date] = { remolques: 0, volumenTotal: 0, volumenDesbrozado: 0 };
      }
      stats[m.date].remolques += 1;
      stats[m.date].volumenTotal += m.remolqueVolume;
      stats[m.date].volumenDesbrozado += m.spreadVolume;
    });

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('RESUMEN POR FECHA', 20, y);
    y += 10;

    Object.entries(stats)
      .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
      .forEach(([fecha, s]) => {
        if (y > 180) {
          doc.addPage();
          y = 24;
        }
        doc.setFontSize(10);
        doc.text(`${fecha}`, 20, y);
        doc.text(`Ingresos: ${s.remolques}`, 75, y);
        doc.text(`Vol. Remolque: ${s.volumenTotal.toFixed(1)} m³`, 120, y);
        doc.text(`Vol. Desbrozado: ${s.volumenDesbrozado.toFixed(1)} m³`, 185, y);
        y += 8;
      });
  } else {
    const totalRemolques = filtered.length;
    const totalVolRemolque = filtered.reduce((sum, m) => sum + m.remolqueVolume, 0);
    const totalVolDesbrozado = filtered.reduce((sum, m) => sum + m.spreadVolume, 0);
    const reductionPct =
      totalVolRemolque > 0
        ? (((totalVolRemolque - totalVolDesbrozado) / totalVolRemolque) * 100).toFixed(1)
        : '0.0';

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('RESUMEN EJECUTIVO', 20, y);
    y += 10;
    doc.setFontSize(10);
    doc.text(`Total de Remolques: ${totalRemolques}`, 20, y);
    y += 7;
    doc.text(`Volumen Total en Remolques: ${totalVolRemolque.toFixed(1)} m³`, 20, y);
    y += 7;
    doc.text(`Volumen Total Desbrozado: ${totalVolDesbrozado.toFixed(1)} m³`, 20, y);
    y += 7;
    doc.text(`Reducción Promedio: ${reductionPct}%`, 20, y);
    y += 12;

    const fincaStats: Record<string, { remolques: number; volumen: number }> = {};
    filtered.forEach((m) => {
      if (!fincaStats[m.origin]) fincaStats[m.origin] = { remolques: 0, volumen: 0 };
      fincaStats[m.origin].remolques += 1;
      fincaStats[m.origin].volumen += m.spreadVolume;
    });

    doc.setFontSize(12);
    doc.text('DESGLOSE POR FINCA', 20, y);
    y += 9;
    Object.entries(fincaStats).forEach(([finca, s]) => {
      if (y > 180) {
        doc.addPage();
        y = 24;
      }
      doc.setFontSize(10);
      doc.text(`${finca}: ${s.remolques} remolques · ${s.volumen.toFixed(1)} m³`, 20, y);
      y += 7;
    });
  }

  if (options.incluirDetalles && filtered.length > 0) {
    doc.addPage();
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('DETALLES POR MATERIAL', 20, 24);
    let dy = 38;
    filtered.forEach((m) => {
      if (dy > 185) {
        doc.addPage();
        dy = 24;
      }
      doc.setFontSize(8.5);
      doc.text(`ID: ${m.id}`, 20, dy);
      doc.text(`Finca: ${m.origin}`, 55, dy);
      doc.text(`Fecha: ${m.date}`, 110, dy);
      doc.text(`Remolque: ${m.remolqueVolume.toFixed(1)} m³`, 155, dy);
      doc.text(`Desbrozado: ${m.spreadVolume.toFixed(1)} m³`, 210, dy);
      dy += 6;
    });
  }

  addChartsPage(doc, filtered, options.incluirGraficos);
  applyPdfFooter(doc);

  const fileName = `Informe_${options.reportType}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
  return fileName;
}

export function generateFullSystemPdfReport(
  piles: Pile[],
  materials: VegetableMaterial[],
  records: DailyRecord[]
): string {
  const doc = new jsPDF('l', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  doc.setFontSize(18);
  doc.setTextColor(22, 163, 74);
  doc.text('SISTEMA DE GESTIÓN DE COMPOST', pageWidth / 2, y, { align: 'center' });
  y += 10;
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Informe General de Operaciones', pageWidth / 2, y, { align: 'center' });
  y += 8;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Generado el ${new Date().toLocaleString('es-ES')}`, pageWidth / 2, y, { align: 'center' });
  y += 14;

  const totalMaterial = materials.reduce((sum, m) => sum + m.spreadVolume, 0);
  const totalVolume = calculateTotalVolume(piles);

  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('RESUMEN GENERAL', 20, y);
  y += 8;
  doc.setFontSize(10);
  doc.text(`Total de Pilas: ${piles.length}`, 20, y);
  y += 6;
  doc.text(`Volumen Actual en Pilas: ${totalVolume.toFixed(1)} m³`, 20, y);
  y += 6;
  doc.text(`Total Material Vegetal (desbrozado): ${totalMaterial.toFixed(1)} m³`, 20, y);
  y += 6;
  doc.text(`Material Disponible: ${getAvailableMaterialVolume(materials).toFixed(1)} m³`, 20, y);
  y += 6;
  doc.text(`Total Registros Diarios: ${records.length}`, 20, y);
  y += 12;

  if (piles.length > 0) {
    doc.setFontSize(12);
    doc.text('PILAS DE COMPOST', 20, y);
    y += 8;
    piles.forEach((pile) => {
      if (y > 180) {
        doc.addPage();
        y = 20;
      }
      const weeks = calculateWeeksElapsed(pile.assemblyDate);
      const currentVol = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
      const phase = getDecompositionPhase(weeks);
      doc.setFontSize(9.5);
      doc.text(
        `Pila ${pile.number} · Armado: ${formatDateLong(pile.assemblyDate)} · Inicial: ${pile.initialVolume.toFixed(1)} m³ · Actual: ${currentVol.toFixed(1)} m³ · ${phase} (${weeks} sem.)`,
        20,
        y
      );
      y += 6;
    });
    y += 8;
  }

  if (materials.length > 0) {
    if (y > 160) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(12);
    doc.text('MATERIAL VEGETAL', 20, y);
    y += 8;
    materials.slice(0, 30).forEach((m) => {
      if (y > 180) {
        doc.addPage();
        y = 20;
      }
      const usage = calculateMaterialUsage(m);
      doc.setFontSize(9);
      doc.text(
        `${m.id} · ${m.origin} · ${m.date} · Remolque: ${m.remolqueVolume.toFixed(1)} m³ · Desbrozado: ${m.spreadVolume.toFixed(1)} m³ · Usado: ${usage.used.toFixed(1)} m³`,
        20,
        y
      );
      y += 6;
    });
  }

  addChartsPage(doc, materials, true);
  applyPdfFooter(doc);
  const fileName = `Informe_Compost_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
  return fileName;
}

export function generateCompostSalesPdf(
  sales: CompostSale[],
  inventory: CompostInventory,
  filterStart: string,
  filterEnd: string,
  filterCustomer: string
): string {
  const doc = new jsPDF('p', 'mm', 'a4');
  doc.setFontSize(16);
  doc.text('Historial de Despachos de Compost', 20, 20);

  const customerQuery = filterCustomer.trim().toLowerCase();
  const filtered = [...sales]
    .filter((s) => {
      const okCustomer =
        !customerQuery || (s.customerName || '').toLowerCase().includes(customerQuery);
      const okStart = !filterStart || new Date(s.date) >= new Date(filterStart);
      const okEnd = !filterEnd || new Date(s.date) <= new Date(filterEnd);
      return okCustomer && okStart && okEnd;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const totalGranel = filtered
    .filter((s) => s.compostType === 'granel')
    .reduce((sum, s) => sum + (s.volume || 0), 0);
  const totalCernido = filtered
    .filter((s) => s.compostType === 'cernido')
    .reduce((sum, s) => sum + (s.volume || 0), 0);

  doc.setFontSize(10.5);
  let y = 32;
  doc.text(
    `Filtros: ${filterStart || '—'} a ${filterEnd || '—'} | Cliente: ${filterCustomer || '—'}`,
    20,
    y
  );
  y += 8;
  doc.text(`Total Despachado (granel): ${totalGranel.toFixed(1)} m³`, 20, y);
  y += 6;
  doc.text(`Total Despachado (cernido): ${totalCernido.toFixed(1)} m³`, 20, y);
  y += 6;
  doc.text(`Movimientos registrados: ${filtered.length}`, 20, y);
  y += 8;
  doc.text(`Inventario actual - Granel: ${inventory.bulk.toFixed(1)} m³ · Cernido: ${inventory.sifted.toFixed(1)} m³`, 20, y);
  y += 10;

  doc.setFontSize(11);
  doc.text('Detalle:', 20, y);
  y += 7;
  doc.setFontSize(9);
  doc.text('Fecha | Tipo | Compost | Volumen (m³) | Receptor', 20, y);
  y += 4;
  doc.line(20, y, 190, y);
  y += 5;

  filtered.forEach((s) => {
    if (y > 278) {
      doc.addPage();
      y = 20;
    }
    const vol = s.volume ?? s.outputVolume ?? 0;
    const row = `${s.date || '—'} | ${s.type} | ${s.compostType || '—'} | ${vol.toFixed(1)} m³ | ${s.customerName || s.reason || '—'}`;
    doc.text(row, 20, y);
    y += 5.5;
  });

  const fileName = `Despachos_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
  return fileName;
}
