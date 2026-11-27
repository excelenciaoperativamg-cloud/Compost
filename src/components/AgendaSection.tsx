import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { DeliverySchedule } from '../types/compost';
import { formatDate, getColombiaHolidays, getISOWeekNumber } from '../utils/compostMath';

interface AgendaSectionProps {
  schedules: DeliverySchedule[];
  onOpenScheduleModal: () => void;
  onOpenPartialDeliveryModal: (schedule: DeliverySchedule) => void;
  onDeleteSchedule: (id: string) => void;
}

export const AgendaSection: React.FC<AgendaSectionProps> = ({
  schedules,
  onOpenScheduleModal,
  onOpenPartialDeliveryModal,
  onDeleteSchedule,
}) => {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const calendarData = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const startWeekday = (monthStart.getDay() + 6) % 7;
    const daysInMonth = monthEnd.getDate();

    const cells: Array<Date | null> = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < trailing; i++) cells.push(null);

    const weeks: Array<{ weekNumber: number; days: Array<Date | null> }> = [];
    for (let i = 0; i < cells.length; i += 7) {
      const refDate = cells[i] || new Date(year, month, 1 + i - startWeekday);
      weeks.push({
        weekNumber: getISOWeekNumber(refDate),
        days: cells.slice(i, i + 7),
      });
    }

    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const byDate: Record<string, DeliverySchedule[]> = {};
    schedules.forEach((s) => {
      if (typeof s.date === 'string' && s.date.startsWith(monthPrefix)) {
        if (!byDate[s.date]) byDate[s.date] = [];
        byDate[s.date].push(s);
      }
    });

    const holidays = getColombiaHolidays(year);
    const rawLabel = monthStart.toLocaleDateString('es-ES', {
      month: 'long',
      year: 'numeric',
    });
    const monthLabel = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);

    return { weeks, byDate, holidays, monthLabel };
  }, [currentMonth, schedules]);

  const groupedSchedules = useMemo(() => {
    const grouped: Record<string, DeliverySchedule[]> = {};
    schedules.forEach((s) => {
      if (!grouped[s.date]) grouped[s.date] = [];
      grouped[s.date].push(s);
    });
    return Object.entries(grouped).sort(
      (a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime()
    );
  }, [schedules]);

  const todayStr = new Date().toDateString();

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
              }
              className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="text-base font-semibold text-slate-900 min-w-44 text-center">
              {calendarData.monthLabel}
            </h2>
            <button
              type="button"
              onClick={() =>
                setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
              }
              className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hoy
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenScheduleModal}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs sm:text-sm font-medium hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Programar Entrega
          </button>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[720px] border border-slate-200 rounded-lg overflow-hidden">
            <div className="grid grid-cols-8 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <div className="py-2.5 px-2 text-center border-r border-slate-200">Sem.</div>
              {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((w) => (
                <div key={w} className="py-2.5 px-2 text-center border-r last:border-r-0 border-slate-200">
                  {w}
                </div>
              ))}
            </div>

            {calendarData.weeks.map((week, idx) => (
              <div
                key={`week-${week.weekNumber}-${idx}`}
                className="grid grid-cols-8 border-b last:border-b-0 border-slate-200"
              >
                <div className="min-h-24 bg-slate-50 border-r border-slate-200 flex items-center justify-center text-xs font-bold font-mono tabular-nums text-slate-500">
                  {week.weekNumber}
                </div>
                {week.days.map((day, dIdx) => {
                  if (!day) {
                    return (
                      <div
                        key={`empty-${idx}-${dIdx}`}
                        className="min-h-24 bg-slate-50/50 border-r last:border-r-0 border-slate-200"
                      />
                    );
                  }
                  const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
                  const items = calendarData.byDate[key] || [];
                  const totalPlanned = items.reduce((s, i) => s + i.plannedVolume, 0);
                  const totalRemaining = items.reduce((s, i) => s + i.remainingVolume, 0);
                  const isToday = day.toDateString() === todayStr;
                  const holidayName = calendarData.holidays[key];

                  return (
                    <div
                      key={key}
                      className={`min-h-24 p-2 border-r last:border-r-0 border-slate-200 flex flex-col justify-between ${
                        isToday ? 'bg-amber-50/70' : 'bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-mono tabular-nums font-semibold ${
                              holidayName ? 'text-red-600' : 'text-slate-800'
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          {items.length > 0 && (
                            <span className="text-[11px] font-mono font-semibold text-emerald-700">
                              {items.length} ent.
                            </span>
                          )}
                        </div>
                        {holidayName && (
                          <p className="text-[10px] text-red-600 leading-tight mt-0.5 truncate" title={holidayName}>
                            {holidayName}
                          </p>
                        )}
                      </div>

                      {items.length > 0 && (
                        <div className="mt-1 space-y-0.5 text-[11px] text-slate-600 font-mono tabular-nums">
                          <p>Prog: {totalPlanned.toFixed(1)} m³</p>
                          <p>Rest: {totalRemaining.toFixed(1)} m³</p>
                          <p className="font-sans text-[10px] text-emerald-800 truncate">
                            {items.map((i) => i.customer).join(', ')}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">Entregas Programadas (Cernido)</h3>

        {groupedSchedules.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100">
            <p className="text-sm font-medium text-slate-900">No hay entregas programadas</p>
            <p className="text-xs text-slate-500 mt-1">
              Programa una entrega de compost cernido para visualizarla en la agenda mensual.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedSchedules.map(([date, items]) => {
              const totalPlanned = items.reduce((s, i) => s + i.plannedVolume, 0);
              const totalRemaining = items.reduce((s, i) => s + i.remainingVolume, 0);
              return (
                <div key={date} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatDate(date)}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-600">
                      Total: {totalPlanned.toFixed(1)} m³ · Restante: {totalRemaining.toFixed(1)} m³
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {items.map((s) => (
                      <div
                        key={s.id}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <span>{s.customer}</span>
                            {s.contact && (
                              <span className="text-xs font-normal text-slate-500">
                                · {s.contact}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
                            <span>Programado: {s.plannedVolume.toFixed(1)} m³</span>
                            <span>Entregado: {s.deliveredVolume.toFixed(1)} m³</span>
                            <span
                              className={
                                s.remainingVolume <= 0
                                  ? 'text-emerald-700 font-semibold'
                                  : 'text-amber-700 font-semibold'
                              }
                            >
                              Restante: {s.remainingVolume.toFixed(1)} m³
                            </span>
                          </div>
                          {s.notes && <p className="text-xs text-slate-500">{s.notes}</p>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={s.remainingVolume <= 0}
                            onClick={() => onOpenPartialDeliveryModal(s)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            Entrega Parcial
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSchedule(s.id)}
                            className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            aria-label="Eliminar programación"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
