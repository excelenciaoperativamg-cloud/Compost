import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { MAX_PILE_VOLUME, WEEKS_TO_MATURATION } from '../constants/compost';
import {
  DailyRecord,
  MergeSuggestion,
  Pile,
  VegetableMaterial,
} from '../types/compost';
import {
  calculateCurrentVolume,
  calculateDaysElapsed,
  calculateMaterialUsage,
  calculateWeeksElapsed,
  formatDate,
  formatHumidityPhase,
  generatePileMergeSuggestions,
  getDecompositionPhase,
  getHumidityPhaseFromRecord,
  getMaturationPercentage,
  getPhaseDescription,
  getPileStatus,
  getVolumeReductionFactor,
  shouldTurnover,
} from '../utils/compostMath';
import { ModalShell } from './OperationalModals';

/* 1. Detalle de Pila */
interface PileDetailModalProps {
  pile: Pile | null;
  records: DailyRecord[];
  onClose: () => void;
  onDeletePile: (pileNumber: string) => void;
}

export const PileDetailModal: React.FC<PileDetailModalProps> = ({
  pile,
  records,
  onClose,
  onDeletePile,
}) => {
  if (!pile) return null;

  const pileRecords = records
    .filter((r) => r.pileNumber === pile.number)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const status = getPileStatus(pile.assemblyDate);
  const percentage = getMaturationPercentage(pile.assemblyDate);
  const weeksElapsed = calculateWeeksElapsed(pile.assemblyDate);
  const daysElapsed = calculateDaysElapsed(pile.assemblyDate);
  const daysRemaining = Math.max(0, WEEKS_TO_MATURATION * 7 - daysElapsed);
  const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
  const phase = getDecompositionPhase(weeksElapsed);

  const temps = pileRecords.map((r) => r.temperature);
  const avgTemp = temps.length > 0 ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : 'N/A';
  const maxTemp = temps.length > 0 ? Math.max(...temps).toFixed(1) : 'N/A';
  const minTemp = temps.length > 0 ? Math.min(...temps).toFixed(1) : 'N/A';

  const oxygens = pileRecords.map((r) => r.oxygen).filter((o): o is number => o !== undefined);
  const avgOxygen = oxygens.length > 0 ? (oxygens.reduce((a, b) => a + b, 0) / oxygens.length).toFixed(1) : 'N/A';

  const humPhases = pileRecords
    .map((r) => getHumidityPhaseFromRecord(r))
    .filter((p): p is number => p !== null);
  const avgHumPhase =
    humPhases.length > 0
      ? Math.round(humPhases.reduce((a, b) => a + b, 0) / humPhases.length)
      : null;

  const probios = pileRecords
    .map((r) => r.probioBalance)
    .filter((p): p is number => p !== undefined && p > 0);
  const totalProbio = probios.reduce((a, b) => a + b, 0).toFixed(1);
  const turnoverCount = pileRecords.filter((r) => r.turnover === 'si').length;

  return (
    <ModalShell title={`Detalle de Pila · ${pile.number}`} onClose={onClose} maxWidth="max-w-4xl">
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Armado / Proyectada</p>
            <p className="text-xs font-semibold font-mono text-slate-900 mt-0.5">
              {formatDate(pile.assemblyDate)}
            </p>
            <p className="text-[11px] text-slate-500 font-mono">{formatDate(pile.projectedDate)}</p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Estado · Progreso</p>
            <p className="text-xs font-semibold text-slate-900 mt-0.5">{status.text}</p>
            <p className="text-xs font-mono text-emerald-700">{percentage}% ({weeksElapsed} sem.)</p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Volumen Actual</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {currentVolume.toFixed(1)} m³
            </p>
            <p className="text-[11px] text-slate-500 font-mono">
              Inicial: {pile.initialVolume.toFixed(1)} m³
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Días restantes</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {daysRemaining} días
            </p>
            <p className="text-[11px] text-slate-500">{phase}</p>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 text-xs text-slate-600 leading-relaxed">
          <span className="font-semibold text-slate-800">{phase}: </span>
          {getPhaseDescription(weeksElapsed)} · Factor de reducción:{' '}
          <span className="font-mono font-semibold">
            {getVolumeReductionFactor(weeksElapsed).toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Temp. Prom / Máx / Mín</p>
            <p className="font-mono font-semibold text-slate-900 mt-1">
              {avgTemp}° / {maxTemp}° / {minTemp}°C
            </p>
          </div>
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Oxígeno Promedio</p>
            <p className="font-mono font-semibold text-slate-900 mt-1">{avgOxygen}%</p>
          </div>
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Humedad Promedio</p>
            <p className="font-semibold text-slate-900 mt-1">
              {avgHumPhase ? formatHumidityPhase(avgHumPhase) : 'N/A'}
            </p>
          </div>
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Bacterias Total</p>
            <p className="font-mono font-semibold text-slate-900 mt-1">{totalProbio} L</p>
          </div>
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Volteos Realizados</p>
            <p className="font-mono font-semibold text-slate-900 mt-1">{turnoverCount}</p>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Historial de Registros ({pileRecords.length})
          </h3>
          {pileRecords.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center border border-slate-200 rounded-lg">
              No hay registros diarios para esta pila todavía.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2 px-3">Fecha</th>
                    <th className="py-2 px-3">Temp.</th>
                    <th className="py-2 px-3">O₂</th>
                    <th className="py-2 px-3">Humedad</th>
                    <th className="py-2 px-3">Bacterias</th>
                    <th className="py-2 px-3">Volteo</th>
                    <th className="py-2 px-3">Recomendación</th>
                    <th className="py-2 px-3">Observaciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pileRecords.map((r, idx) => {
                    const rec = shouldTurnover(r.temperature);
                    return (
                      <tr key={`${r.date}-${idx}`}>
                        <td className="py-2 px-3 font-mono whitespace-nowrap">
                          {formatDate(r.date)}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold">
                          {r.temperature.toFixed(1)}°C
                        </td>
                        <td className="py-2 px-3 font-mono">
                          {r.oxygen !== undefined ? `${r.oxygen.toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-2 px-3">
                          {formatHumidityPhase(getHumidityPhaseFromRecord(r))}
                        </td>
                        <td className="py-2 px-3 font-mono">
                          {r.probioBalance && r.probioBalance > 0
                            ? `${r.probioBalance.toFixed(1)} L`
                            : '—'}
                        </td>
                        <td className="py-2 px-3">{r.turnover === 'si' ? 'Sí' : 'No'}</td>
                        <td className="py-2 px-3 text-slate-600">
                          {rec.should === true
                            ? 'Debe voltearse'
                            : rec.should === false
                              ? 'No voltear'
                              : 'Opcional'}
                        </td>
                        <td className="py-2 px-3 text-slate-500">{r.observations || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-between items-center">
          <button
            type="button"
            onClick={() => onDeletePile(pile.number)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar Pila
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* 2. Detalle de Material */
interface MaterialDetailModalProps {
  material: VegetableMaterial | null;
  onClose: () => void;
  onDeleteMaterial: (id: string) => void;
}

export const MaterialDetailModal: React.FC<MaterialDetailModalProps> = ({
  material,
  onClose,
  onDeleteMaterial,
}) => {
  if (!material) return null;
  const usage = calculateMaterialUsage(material);

  return (
    <ModalShell title={`Detalle de Material · ${material.id}`} onClose={onClose}>
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Origen</p>
            <p className="font-semibold text-slate-900 mt-0.5">{material.origin}</p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Fecha de ingreso</p>
            <p className="font-mono font-semibold text-slate-900 mt-0.5">
              {formatDate(material.date)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Uso acumulado</p>
            <p className="font-mono font-semibold text-emerald-700 mt-0.5">
              {usage.percentage.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Volumen en Remolque</p>
            <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
              {material.remolqueVolume.toFixed(1)} m³
            </p>
          </div>
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Después de Desbrozar (50%)</p>
            <p className="text-base font-bold font-mono text-emerald-700 mt-0.5">
              {material.spreadVolume.toFixed(1)} m³
            </p>
          </div>
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Volumen Usado</p>
            <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
              {usage.used.toFixed(1)} m³
            </p>
          </div>
          <div className="p-3 rounded-lg border border-slate-200">
            <p className="text-slate-500">Volumen Disponible</p>
            <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
              {usage.remaining.toFixed(1)} m³
            </p>
          </div>
        </div>

        {material.observations && (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <span className="font-semibold">Observaciones: </span>
            {material.observations}
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 flex justify-between items-center">
          <button
            type="button"
            onClick={() => onDeleteMaterial(material.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar Material
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* 3. Sugerencias y Unión Manual de Pilas */
interface MergeSuggestionsModalProps {
  open: boolean;
  piles: Pile[];
  onClose: () => void;
  onExecuteManualMerge: (selectedNumbers: string[]) => void;
  onExecuteSuggestedMerge: (suggestion: MergeSuggestion) => void;
}

export const MergeSuggestionsModal: React.FC<MergeSuggestionsModalProps> = ({
  open,
  piles,
  onClose,
  onExecuteManualMerge,
  onExecuteSuggestedMerge,
}) => {
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (open) setSelected([]);
  }, [open]);

  if (!open) return null;

  const activePiles = piles.filter(
    (p) => calculateCurrentVolume(p.initialVolume, p.assemblyDate) > 0
  );
  const suggestions = generatePileMergeSuggestions(piles);

  const togglePile = (num: string) => {
    setSelected((prev) => {
      if (prev.includes(num)) return prev.filter((x) => x !== num);
      if (prev.length >= 3) return prev;
      return [...prev, num];
    });
  };

  const selectedVolume = activePiles
    .filter((p) => selected.includes(p.number))
    .reduce((sum, p) => sum + calculateCurrentVolume(p.initialVolume, p.assemblyDate), 0);

  return (
    <ModalShell
      title="Unión y Optimización de Pilas"
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="p-6 space-y-6">
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Unión Manual de Pilas</h3>
              <p className="text-xs text-slate-500">
                Selecciona 2 o 3 pilas activas. El nombre resultante conservará sus códigos (ej. 2-11).
              </p>
            </div>
            {selected.length >= 2 && (
              <span className="text-xs font-mono font-semibold text-emerald-700">
                Combinado: {selectedVolume.toFixed(1)} m³
              </span>
            )}
          </div>

          {activePiles.length < 2 ? (
            <p className="text-xs text-slate-500">
              Se necesitan al menos 2 pilas activas para realizar una unión manual.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                {activePiles.map((p) => {
                  const vol = calculateCurrentVolume(p.initialVolume, p.assemblyDate);
                  const weeks = calculateWeeksElapsed(p.assemblyDate);
                  const checked = selected.includes(p.number);
                  return (
                    <label
                      key={p.number}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'border-emerald-600 bg-emerald-50/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePile(p.number)}
                        className="mt-0.5"
                      />
                      <div className="text-xs">
                        <p className="font-mono font-semibold text-slate-900">Pila {p.number}</p>
                        <p className="text-slate-500">
                          {vol.toFixed(1)} m³ · {weeks} sem. · {getDecompositionPhase(weeks)}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={selected.length < 2 || selected.length > 3}
                onClick={() => onExecuteManualMerge(selected)}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Unir {selected.length} pilas seleccionadas
              </button>
            </>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Sugerencias Automáticas ({suggestions.length})
          </h3>

          {suggestions.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 border border-slate-200 rounded-lg text-center">
              No hay sugerencias automáticas cercanas al objetivo de {MAX_PILE_VOLUME} m³ en este
              momento. Puedes usar la unión manual superior.
            </p>
          ) : (
            <div className="space-y-3">
              {suggestions.map((s) => (
                <div
                  key={s.id}
                  className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">{s.description}</h4>
                      <p className="text-xs text-slate-500">
                        {s.phase} · Eficiencia {s.efficiency}%
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        s.priority === 'high'
                          ? 'text-red-600'
                          : s.priority === 'medium'
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                      }`}
                    >
                      {s.priority === 'high'
                        ? 'Alta prioridad'
                        : s.priority === 'medium'
                          ? 'Media prioridad'
                          : 'Sugerida'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {s.piles.map((p) => (
                      <div key={p.number} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="font-mono font-semibold text-slate-900">{p.number}</p>
                        <p className="text-slate-500 font-mono">
                          {p.currentVolume.toFixed(1)} m³ · {p.age} sem.
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="text-xs text-slate-600">
                      Volumen combinado:{' '}
                      <strong className="font-mono text-slate-900">
                        {s.combinedVolume.toFixed(1)} m³
                      </strong>{' '}
                      · {s.benefit}
                    </div>
                    <button
                      type="button"
                      onClick={() => onExecuteSuggestedMerge(s)}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer"
                    >
                      Unir Estas Pilas
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
