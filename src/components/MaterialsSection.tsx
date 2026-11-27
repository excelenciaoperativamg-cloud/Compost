import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { MAX_PILE_VOLUME } from '../constants/compost';
import { Pile, VegetableMaterial } from '../types/compost';
import {
  calculateMaterialUsage,
  formatDate,
  getAvailableMaterialVolume,
} from '../utils/compostMath';
import { MaterialCharts } from './MaterialCharts';

interface MaterialsSectionProps {
  materials: VegetableMaterial[];
  piles: Pile[];
  onSelectMaterial: (id: string) => void;
  onOpenMaterialForm: () => void;
}

const ITEMS_PER_PAGE = 4;

export const MaterialsSection: React.FC<MaterialsSectionProps> = ({
  materials,
  piles,
  onSelectMaterial,
  onOpenMaterialForm,
}) => {
  const [page, setPage] = useState(0);

  const totalPileInitialVolume = piles.reduce((sum, p) => sum + p.initialVolume, 0);
  const availableMaterial = getAvailableMaterialVolume(materials);
  const usedMaterial = materials.reduce((sum, m) => sum + (m.usedVolume || 0), 0);
  const partialPiles = piles.filter((p) => p.isPartial).length;
  const completePiles = piles.length - partialPiles;
  const remainingForNext =
    availableMaterial >= MAX_PILE_VOLUME ? availableMaterial - MAX_PILE_VOLUME : 0;

  const sortedMaterials = useMemo(
    () =>
      [...materials].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [materials]
  );

  const totalPages = Math.max(1, Math.ceil(sortedMaterials.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = sortedMaterials.slice(
    safePage * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE + ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Volumen Inicial en Pilas</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {totalPileInitialVolume.toFixed(1)} m³
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {piles.length} pilas ({completePiles} completas · {partialPiles} parciales)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Material Disponible</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {availableMaterial.toFixed(1)} m³
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {remainingForNext > 0
              ? `Faltan ${(MAX_PILE_VOLUME - remainingForNext).toFixed(1)} m³ para otra pila`
              : 'Desbrozado listo para asignación'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Material Usado en Pilas</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {usedMaterial.toFixed(1)} m³
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {materials.length} ingresos registrados (50% reducción al desbrozar)
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Registros de Material Vegetal</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {sortedMaterials.length === 0
                ? 'Sin registros todavía'
                : `Mostrando ${safePage * ITEMS_PER_PAGE + 1}–${Math.min((safePage + 1) * ITEMS_PER_PAGE, sortedMaterials.length)} de ${sortedMaterials.length} · Página ${safePage + 1} de ${totalPages}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {sortedMaterials.length > ITEMS_PER_PAGE && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Siguiente
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onOpenMaterialForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar Ingreso
            </button>
          </div>
        </div>

        {sortedMaterials.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100">
            <p className="text-sm font-medium text-slate-900">No hay material vegetal registrado</p>
            <p className="text-xs text-slate-500 mt-1">
              Ingresa remolques por sede para distribuir automáticamente en pilas de compostaje.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {pageItems.map((m) => {
              const usage = calculateMaterialUsage(m);
              return (
                <div
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectMaterial(m.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMaterial(m.id);
                    }
                  }}
                  className="border border-slate-200 rounded-xl p-4 hover:border-emerald-600/60 transition-colors cursor-pointer bg-slate-50/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold font-mono text-slate-900">{m.id}</span>
                      <span className="text-xs font-medium text-slate-600 truncate">
                        {m.origin}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{formatDate(m.date)}</p>

                    <dl className="mt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Remolque</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-800">
                          {m.remolqueVolume.toFixed(1)} m³
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Desbrozado</dt>
                        <dd className="font-mono tabular-nums font-semibold text-emerald-700">
                          {m.spreadVolume.toFixed(1)} m³
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Usado · Disp.</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-800">
                          {usage.used.toFixed(1)} · {usage.remaining.toFixed(1)} m³
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>Uso</span>
                      <span className="font-mono tabular-nums">{usage.percentage.toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600"
                        style={{ width: `${usage.percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <MaterialCharts materials={materials} />
    </div>
  );
};
