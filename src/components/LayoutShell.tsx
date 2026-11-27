import React from 'react';
import {
  BarChart3,
  CalendarDays,
  Cloud,
  FileDown,
  Layers,
  Leaf,
  Menu,
  Plus,
  ClipboardCheck,
  Truck,
  X,
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { ConfirmDialogState, SectionKey, SyncState, ToastMessage } from '../types/compost';

interface SidebarProps {
  activeSection: SectionKey;
  onSelectSection: (section: SectionKey) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  syncState: SyncState;
  projectId?: string;
}

const NAV_ITEMS: Array<{ key: SectionKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overview', label: 'Resumen General', icon: BarChart3 },
  { key: 'piles', label: 'Estado de Pilas', icon: Layers },
  { key: 'materials', label: 'Material Vegetal', icon: Leaf },
  { key: 'dispatch', label: 'Despachos', icon: Truck },
  { key: 'agenda', label: 'Agenda Entregas', icon: CalendarDays },
  { key: 'reports', label: 'Informes y Respaldo', icon: FileDown },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  syncState,
  projectId,
}) => {
  const syncLabel =
    syncState === 'connected'
      ? `Nube conectada${projectId ? ` · ${projectId}` : ''}`
      : syncState === 'syncing'
        ? 'Sincronizando datos...'
        : syncState === 'error'
          ? 'Modo local (sin conexión nube)'
          : 'Almacenamiento local activo';

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Leaf className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              CompostOps
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onSelectSection(item.key);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 space-y-2">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Cloud
            className={`h-3.5 w-3.5 shrink-0 ${
              syncState === 'connected'
                ? 'text-emerald-600'
                : syncState === 'error'
                  ? 'text-amber-600'
                  : 'text-slate-400'
            }`}
          />
          <span className="truncate">{syncLabel}</span>
        </div>
        <p className="text-xs text-slate-400">Analista MTTO · Gestión de Compost</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};

interface HeaderBarProps {
  activeSection: SectionKey;
  onOpenMobileMenu: () => void;
  onOpenMaterialForm: () => void;
  onOpenDailyRecordForm: () => void;
}

const SECTION_TITLES: Record<SectionKey, string> = {
  overview: 'Resumen General',
  piles: 'Estado de Pilas',
  materials: 'Ingreso de Material Vegetal',
  dispatch: 'Despachos e Inventario',
  agenda: 'Agenda de Entregas (Cernido)',
  reports: 'Informes y Respaldo',
};

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeSection,
  onOpenMobileMenu,
  onOpenMaterialForm,
  onOpenDailyRecordForm,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Abrir menú"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 whitespace-nowrap">Compostera</span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
          <h1 className="font-semibold text-slate-900 truncate">{SECTION_TITLES[activeSection]}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenDailyRecordForm}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ClipboardCheck className="h-4 w-4 text-slate-500" />
          <span className="hidden sm:inline">Registro Diario</span>
          <span className="sm:hidden">Registro</span>
        </button>
        <button
          type="button"
          onClick={onOpenMaterialForm}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs sm:text-sm font-medium hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Ingreso Material</span>
        </button>
      </div>
    </header>
  );
};

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'warning' || toast.variant === 'error'
              ? AlertTriangle
              : Info;
        const borderClass =
          toast.variant === 'success'
            ? 'border-emerald-200'
            : toast.variant === 'warning'
              ? 'border-amber-200'
              : toast.variant === 'error'
                ? 'border-red-200'
                : 'border-slate-200';
        const iconColor =
          toast.variant === 'success'
            ? 'text-emerald-600'
            : toast.variant === 'warning'
              ? 'text-amber-600'
              : toast.variant === 'error'
                ? 'text-red-600'
                : 'text-blue-600';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-white border ${borderClass} rounded-xl p-3.5 shadow-lg flex items-start gap-3`}
          >
            <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-slate-600 mt-0.5 whitespace-pre-line">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5"
              aria-label="Cerrar notificación"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

interface ConfirmDialogProps {
  dialog: ConfirmDialogState | null;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ dialog, onCancel }) => {
  if (!dialog) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
        <h3 className="text-base font-semibold text-slate-900">{dialog.title}</h3>
        <p className="mt-2 text-sm text-slate-600 whitespace-pre-line leading-relaxed">
          {dialog.message}
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              dialog.onConfirm();
              onCancel();
            }}
            className={`px-4 py-2 rounded-lg text-sm font-medium text-white cursor-pointer ${
              dialog.destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            {dialog.confirmLabel || 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
};
