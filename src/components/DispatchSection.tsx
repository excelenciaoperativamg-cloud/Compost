import React, { useMemo, useState } from 'react';
import { FileDown, Package, RefreshCw, Trash2, Truck } from 'lucide-react';
import { CompostInventory, CompostSale } from '../types/compost';
import { formatDate } from '../utils/compostMath';

interface DispatchSectionProps {
  sales: CompostSale[];
  inventory: CompostInventory;
  onOpenSaleModal: () => void;
  onOpenSiftingModal: () => void;
  onOpenInventoryModal: () => void;
  onGenerateSalesPdf: (start: string, end: string, customer: string) => void;
  onClearHistory: () => void;
}

export const DispatchSection: React.FC<DispatchSectionProps> = ({
  sales,
  inventory,
  onOpenSaleModal,
  onOpenSiftingModal,
  onOpenInventoryModal,
  onGenerateSalesPdf,
  onClearHistory,
}) => {
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd, setFilterEnd] = useState('');
  const [filterCustomer, setFilterCustomer] = useState('');

  const totalDispatched = sales
    .filter((s) => s.type === 'despacho')
    .reduce((sum, s) => sum + (s.volume || 0), 0);

  const totalSiftedProcessed = sales
    .filter((s) => s.type === 'sifting')
    .reduce((sum, s) => sum + (s.outputVolume || 0), 0);

  const filteredSales = useMemo(() => {
    const query = filterCustomer.trim().toLowerCase();
    return [...sales]
      .filter((s) => {
        const okCustomer =
          !query ||
          (s.customerName || '').toLowerCase().includes(query) ||
          (s.observations || '').toLowerCase().includes(query);
        const okStart = !filterStart || new Date(s.date) >= new Date(filterStart);
        const okEnd = !filterEnd || new Date(s.date) <= new Date(filterEnd);
        return okCustomer && okStart && okEnd;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [sales, filterStart, filterEnd, filterCustomer]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Inventario Disponible</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Habilitado desde semana 9 de maduración
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenInventoryModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Package className="h-3.5 w-3.5" />
              Ajustes e Inventario
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <p className="text-xs text-slate-500">Compost a Granel</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {inventory.bulk.toFixed(1)} m³
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <p className="text-xs text-slate-500">Compost Cernido</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
                {inventory.sifted.toFixed(1)} m³
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSiftingModal}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4 text-slate-500" />
            Procesar Cernido desde Granel
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Resumen de Despachos</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Entregas en modalidad donativo a clientes y receptores
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSaleModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs sm:text-sm font-medium hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Truck className="h-4 w-4" />
              Registrar Despacho
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <p className="text-xs text-slate-500">Total Despachado</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {totalDispatched.toFixed(1)} m³
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <p className="text-xs text-slate-500">Cernido Procesado</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {totalSiftedProcessed.toFixed(1)} m³
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onGenerateSalesPdf(filterStart, filterEnd, filterCustomer)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <FileDown className="h-4 w-4" />
              PDF Despachos
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              disabled={sales.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-xs sm:text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Borrar Historial
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">Historial de Movimientos</h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={filterStart}
              onChange={(e) => setFilterStart(e.target.value)}
              aria-label="Fecha inicio"
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <input
              type="date"
              value={filterEnd}
              onChange={(e) => setFilterEnd(e.target.value)}
              aria-label="Fecha fin"
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={filterCustomer}
              onChange={(e) => setFilterCustomer(e.target.value)}
              placeholder="Filtrar por receptor..."
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg w-44"
            />
          </div>
        </div>

        {filteredSales.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100">
            <p className="text-sm font-medium text-slate-900">No hay despachos o movimientos</p>
            <p className="text-xs text-slate-500 mt-1">
              Registra un despacho o procesa compost cernido desde granel.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-3">Fecha</th>
                  <th className="py-2.5 px-3">Movimiento</th>
                  <th className="py-2.5 px-3">Presentación</th>
                  <th className="py-2.5 px-3 text-right">Volumen</th>
                  <th className="py-2.5 px-3">Receptor / Motivo</th>
                  <th className="py-2.5 px-3">Observaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredSales.map((s) => {
                  const vol = s.volume ?? s.outputVolume ?? 0;
                  const typeLabel =
                    s.type === 'despacho'
                      ? 'Despacho (Donativo)'
                      : s.type === 'sifting'
                        ? 'Cernido'
                        : 'Ajuste / Eliminación';
                  const compLabel =
                    s.compostType === 'granel' || s.compostType === 'bulk'
                      ? 'Granel'
                      : s.compostType === 'cernido' || s.compostType === 'sifted'
                        ? 'Cernido'
                        : s.type === 'sifting'
                          ? 'Granel -> Cernido'
                          : '—';
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatDate(s.date)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {typeLabel}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{compLabel}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {vol.toFixed(1)} m³
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {s.customerName || s.reason || '—'}
                        {s.customerContact ? ` · ${s.customerContact}` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">
                        {s.observations || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
