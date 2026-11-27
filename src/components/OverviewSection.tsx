import React from 'react';
import {
  FileText,
  GitMerge,
  HardHat,
  Layers,
  Thermometer,
  Activity,
  Package,
  ArrowRight,
} from 'lucide-react';
import { MAX_PILE_VOLUME } from '../constants/compost';
import { DailyRecord, Pile, SectionKey, VegetableMaterial } from '../types/compost';
import {
  calculateSystemEfficiency,
  calculateTotalVolume,
  generatePileMergeSuggestions,
  generateSmartRecommendations,
  getAvailableMaterialVolume,
  getAverageTemperature,
  getPhasesDistribution,
  getSiteOccupancy,
} from '../utils/compostMath';

interface OverviewSectionProps {
  piles: Pile[];
  dailyRecords: DailyRecord[];
  vegetableMaterials: VegetableMaterial[];
  onNavigate: (section: SectionKey) => void;
  onOpenExistingPile: () => void;
  onOpenMergeSuggestions: () => void;
  onOpenReportFilters: () => void;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  piles,
  dailyRecords,
  vegetableMaterials,
  onNavigate,
  onOpenExistingPile,
  onOpenMergeSuggestions,
  onOpenReportFilters,
}) => {
  const totalVolume = calculateTotalVolume(piles);
  const avgTemp = getAverageTemperature(piles, dailyRecords);
  const efficiency = calculateSystemEfficiency(piles);
  const occupancy = getSiteOccupancy(piles);
  const availableMaterial = getAvailableMaterialVolume(vegetableMaterials);
  const recommendations = generateSmartRecommendations(piles, dailyRecords);
  const phases = getPhasesDistribution(piles);
  const mergeSuggestions = generatePileMergeSuggestions(piles);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pilas Activas</span>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {piles.length}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              / {occupancy.max} máx.
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {occupancy.available} espacios físicos disponibles
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Volumen Actual en Pilas</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {totalVolume.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">m³</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Objetivo por pila: {MAX_PILE_VOLUME} m³
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Temperatura Promedio</span>
            <Thermometer className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {avgTemp.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">°C</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {dailyRecords.length} registros diarios acumulados
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Eficiencia Operativa</span>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {efficiency}
            </span>
            <span className="text-xs text-slate-500">%</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Material disponible: {availableMaterial.toFixed(1)} m³
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Capacidad Física de Compostera</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ocupación operativa del patio de compostaje ({occupancy.current} de {occupancy.max} posiciones)
              </p>
            </div>
            <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
              {occupancy.percentage}% ocupado
            </span>
          </div>

          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                occupancy.percentage >= 90
                  ? 'bg-red-600'
                  : occupancy.percentage >= 75
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
              }`}
              style={{ width: `${Math.min(100, occupancy.percentage)}%` }}
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-500 mb-3">Distribución por Fase</h3>
            {phases.length === 0 ? (
              <p className="text-sm text-slate-500">No hay pilas activas para clasificar por fase.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {phases.map((item) => (
                  <div
                    key={item.phase}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/70"
                  >
                    <span className="text-sm font-medium text-slate-700">{item.phase}</span>
                    <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                      {item.count} {item.count === 1 ? 'pila' : 'pilas'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Acciones Operativas</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Herramientas directas de control y optimización
            </p>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={onOpenExistingPile}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <HardHat className="h-4 w-4 text-slate-500" />
                  Registrar Pila Existente
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={onOpenMergeSuggestions}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <GitMerge className="h-4 w-4 text-slate-500" />
                  Unir Pilas ({mergeSuggestions.length} sugerencias)
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={onOpenReportFilters}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-slate-500" />
                  Generar Informe PDF
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('piles')}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 text-left cursor-pointer"
          >
            Ver todas las pilas activas →
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recomendaciones Operativas</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Diagnóstico automático basado en temperatura, maduración y ocupación
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recommendations.map((rec, idx) => (
            <div
              key={`${rec.title}-${idx}`}
              className="p-4 rounded-lg border border-slate-200 bg-slate-50/60"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{rec.title}</h3>
                <span
                  className={`text-xs font-medium ${
                    rec.severity === 'alert'
                      ? 'text-red-600'
                      : rec.severity === 'warning'
                        ? 'text-amber-600'
                        : 'text-emerald-700'
                  }`}
                >
                  {rec.severity === 'alert'
                    ? 'Atención'
                    : rec.severity === 'warning'
                      ? 'Preventivo'
                      : 'Nominal'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{rec.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
