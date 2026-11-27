import React, { useMemo, useState } from 'react';
import { GitMerge, HardHat, Search, Thermometer } from 'lucide-react';
import { MAX_PILE_VOLUME, WEEKS_TO_DISPATCH } from '../constants/compost';
import { DailyRecord, Pile } from '../types/compost';
import {
  calculateCurrentVolume,
  calculateDaysElapsed,
  calculateTotalVolume,
  calculateWeeksElapsed,
  formatDate,
  getDecompositionPercentage,
  getDecompositionPhase,
  getLastTemperature,
  getMaturationPercentage,
  getPileStatus,
  getSiteOccupancy,
  getWeeklyReductionPercentage,
} from '../utils/compostMath';

interface PilesSectionProps {
  piles: Pile[];
  dailyRecords: DailyRecord[];
  onSelectPile: (pileNumber: string) => void;
  onOpenExistingPile: () => void;
  onOpenMergeSuggestions: () => void;
  onOpenMaterialForm: () => void;
}

type PileFilter = 'all' | 'active' | 'partial' | 'dispatch' | 'ready';

export const PilesSection: React.FC<PilesSectionProps> = ({
  piles,
  dailyRecords,
  onSelectPile,
  onOpenExistingPile,
  onOpenMergeSuggestions,
  onOpenMaterialForm,
}) => {
  const [filter, setFilter] = useState<PileFilter>('all');
  const [search, setSearch] = useState('');

  const occupancy = getSiteOccupancy(piles);
  const totalVolume = calculateTotalVolume(piles);

  const filteredPiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...piles]
      .sort((a, b) => new Date(b.assemblyDate).getTime() - new Date(a.assemblyDate).getTime())
      .filter((pile) => {
        if (query && !pile.number.toLowerCase().includes(query)) return false;
        const weeks = calculateWeeksElapsed(pile.assemblyDate);
        const pct = getMaturationPercentage(pile.assemblyDate);
        if (filter === 'partial') return Boolean(pile.isPartial);
        if (filter === 'dispatch') return weeks >= WEEKS_TO_DISPATCH && pct < 100;
        if (filter === 'ready') return pct >= 100;
        if (filter === 'active') return pct < 100;
        return true;
      });
  }, [piles, filter, search]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-slate-500">Volumen Total Actual</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {totalVolume.toFixed(1)} m³
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div>
            <p className="text-xs text-slate-500">Ocupación Compostera</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {occupancy.current} / {occupancy.max} ({occupancy.percentage}%)
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div>
            <p className="text-xs text-slate-500">Umbral Pila Automática</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {MAX_PILE_VOLUME.toFixed(1)} m³
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenExistingPile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HardHat className="h-4 w-4 text-slate-500" />
            Pila Existente
          </button>
          <button
            type="button"
            onClick={onOpenMergeSuggestions}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs sm:text-sm font-medium hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitMerge className="h-4 w-4" />
            Sugerencias de Unión
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              ['all', 'Todas'],
              ['active', 'En proceso'],
              ['partial', 'Parciales'],
              ['dispatch', 'Aptas despacho'],
              ['ready', 'Listas para usar'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar número de pila..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>
      </div>

      {filteredPiles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            {piles.length === 0 ? 'No hay pilas registradas' : 'Ninguna pila coincide con el filtro'}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            {piles.length === 0
              ? 'Registra ingreso de material vegetal o una pila existente para iniciar el seguimiento.'
              : 'Prueba cambiando el filtro seleccionado o el término de búsqueda.'}
          </p>
          {piles.length === 0 && (
            <button
              type="button"
              onClick={onOpenMaterialForm}
              className="mt-4 px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
            >
              Registrar primer material
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPiles.map((pile) => {
            const status = getPileStatus(pile.assemblyDate);
            const percentage = getMaturationPercentage(pile.assemblyDate);
            const weeksElapsed = calculateWeeksElapsed(pile.assemblyDate);
            const daysElapsed = calculateDaysElapsed(pile.assemblyDate);
            const lastTemp = getLastTemperature(pile.number, dailyRecords);
            const recordCount = dailyRecords.filter((r) => r.pileNumber === pile.number).length;
            const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
            const phase = getDecompositionPhase(weeksElapsed);
            const decompositionPct = getDecompositionPercentage(pile.assemblyDate);
            const weeklyReduction = getWeeklyReductionPercentage(pile.assemblyDate);
            const isPartial = Boolean(pile.isPartial);
            const partialProgress = isPartial
              ? Math.min(100, (pile.initialVolume / MAX_PILE_VOLUME) * 100)
              : 100;

            const originTag = pile.isExisting
              ? 'Existente'
              : pile.isAutoCreated
                ? 'Automática'
                : 'Manual';

            return (
              <div
                key={pile.number}
                onClick={() => onSelectPile(pile.number)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPile(pile.number);
                  }
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-600/60 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 font-mono">
                        {pile.number}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {originTag}
                        {isPartial ? ' · Parcial' : ''} · {weeksElapsed} sem. ({daysElapsed} d.)
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        status.status === 'ready'
                          ? 'text-emerald-700'
                          : status.status === 'dispatch'
                            ? 'text-blue-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {status.text}
                    </span>
                  </div>

                  {isPartial && (
                    <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <div className="flex items-center justify-between text-xs font-medium text-amber-900 mb-1.5">
                        <span>Llenado parcial</span>
                        <span className="font-mono tabular-nums">
                          {pile.initialVolume.toFixed(1)} / {MAX_PILE_VOLUME} m³ ({partialProgress.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-amber-200/70 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-600"
                          style={{ width: `${partialProgress}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-amber-800 mt-1 font-mono tabular-nums">
                        Faltan {(pile.neededVolume || Math.max(0, MAX_PILE_VOLUME - pile.initialVolume)).toFixed(1)} m³
                      </p>
                    </div>
                  )}

                  <dl className="mt-4 space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <dt className="text-slate-500">Armado / Proyectada</dt>
                      <dd className="font-medium text-slate-800 font-mono tabular-nums">
                        {formatDate(pile.assemblyDate)} · {formatDate(pile.projectedDate)}
                      </dd>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <dt className="text-slate-500">Volumen actual</dt>
                      <dd className="font-semibold text-slate-900 font-mono tabular-nums">
                        {currentVolume.toFixed(1)} m³
                        {!pile.isExisting && (
                          <span className="text-slate-400 font-normal">
                            {' '}
                            (ini. {pile.initialVolume.toFixed(1)})
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <dt className="text-slate-500">Fase · Descomposición</dt>
                      <dd className="font-medium text-slate-800">
                        {phase} · <span className="font-mono tabular-nums">{decompositionPct}%</span>
                      </dd>
                    </div>
                    <div className="flex justify-between py-1">
                      <dt className="text-slate-500">Reducción sem. · Registros</dt>
                      <dd className="font-medium text-slate-800 font-mono tabular-nums">
                        {weeklyReduction}% · {recordCount} reg.
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  {lastTemp !== null && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Thermometer className="h-3.5 w-3.5 text-slate-400" />
                        Última temperatura
                      </span>
                      <span
                        className={`font-semibold font-mono tabular-nums ${
                          lastTemp >= 65
                            ? 'text-red-600'
                            : lastTemp >= 56
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {lastTemp.toFixed(1)} °C
                      </span>
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-500">Progreso de maduración</span>
                      <span className="font-semibold font-mono tabular-nums text-slate-900">
                        {percentage}%
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
