import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { VegetableMaterial } from '../types/compost';

interface MaterialChartsProps {
  materials: VegetableMaterial[];
}

export const MaterialCharts: React.FC<MaterialChartsProps> = ({ materials }) => {
  const originRef = useRef<HTMLCanvasElement | null>(null);
  const monthRef = useRef<HTMLCanvasElement | null>(null);
  const totalRef = useRef<HTMLCanvasElement | null>(null);
  const recentRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (materials.length === 0) return;

    const instances: Chart[] = [];

    if (originRef.current) {
      const originData: Record<string, { total: number; used: number; available: number }> = {};
      materials.forEach((m) => {
        if (!originData[m.origin]) originData[m.origin] = { total: 0, used: 0, available: 0 };
        originData[m.origin].total += m.spreadVolume;
        originData[m.origin].used += m.usedVolume || 0;
        originData[m.origin].available += m.spreadVolume - (m.usedVolume || 0);
      });
      const origins = Object.keys(originData);
      instances.push(
        new Chart(originRef.current, {
          type: 'doughnut',
          data: {
            labels: origins,
            datasets: [
              {
                label: 'Volumen Total (m³)',
                data: origins.map((o) => originData[o].total),
                backgroundColor: ['#16a34a', '#2563eb', '#d97706', '#7c3aed', '#dc2626', '#0891b2'],
                borderWidth: 2,
                borderColor: '#ffffff',
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { usePointStyle: true, padding: 10 } },
            },
          },
        })
      );
    }

    if (monthRef.current) {
      const monthData: Record<string, { name: string; total: number }> = {};
      materials.forEach((m) => {
        const d = new Date(`${m.date}T00:00:00`);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const name = d.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
        if (!monthData[key]) monthData[key] = { name, total: 0 };
        monthData[key].total += m.spreadVolume;
      });
      const keys = Object.keys(monthData).sort();
      instances.push(
        new Chart(monthRef.current, {
          type: 'bar',
          data: {
            labels: keys.map((k) => monthData[k].name),
            datasets: [
              {
                label: 'Volumen (m³)',
                data: keys.map((k) => monthData[k].total),
                backgroundColor: 'rgba(37, 99, 235, 0.85)',
                borderRadius: 4,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } },
          },
        })
      );
    }

    if (totalRef.current) {
      const originTotals: Record<string, number> = {};
      materials.forEach((m) => {
        originTotals[m.origin] = (originTotals[m.origin] || 0) + m.spreadVolume;
      });
      const sorted = Object.entries(originTotals).sort((a, b) => b[1] - a[1]);
      instances.push(
        new Chart(totalRef.current, {
          type: 'bar',
          data: {
            labels: sorted.map(([o]) => o),
            datasets: [
              {
                label: 'Volumen Total (m³)',
                data: sorted.map(([, v]) => v),
                backgroundColor: ['#16a34a', '#2563eb', '#d97706', '#7c3aed', '#dc2626', '#0891b2'],
                borderRadius: 4,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } },
          },
        })
      );
    }

    if (recentRef.current) {
      const last7Days: string[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        last7Days.push(`${y}-${m}-${day}`);
      }
      const counts: Record<string, number> = {};
      last7Days.forEach((d) => (counts[d] = 0));
      materials.forEach((m) => {
        if (Object.prototype.hasOwnProperty.call(counts, m.date)) {
          counts[m.date] += 1;
        }
      });

      instances.push(
        new Chart(recentRef.current, {
          type: 'line',
          data: {
            labels: last7Days.map((day) =>
              new Date(`${day}T00:00:00`).toLocaleDateString('es-ES', {
                weekday: 'short',
                day: 'numeric',
              })
            ),
            datasets: [
              {
                label: 'Registros',
                data: last7Days.map((day) => counts[day]),
                borderColor: '#16a34a',
                backgroundColor: 'rgba(22, 163, 74, 0.12)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.35,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
          },
        })
      );
    }

    return () => {
      instances.forEach((chart) => chart.destroy());
    };
  }, [materials]);

  if (materials.length === 0) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Material por Sede</h3>
        <div className="h-52 relative">
          <canvas ref={originRef} />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Volumen por Mes</h3>
        <div className="h-52 relative">
          <canvas ref={monthRef} />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Volumen Total por Sede</h3>
        <div className="h-52 relative">
          <canvas ref={totalRef} />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Ingresos Recientes (7 días)</h3>
        <div className="h-52 relative">
          <canvas ref={recentRef} />
        </div>
      </div>
    </div>
  );
};
