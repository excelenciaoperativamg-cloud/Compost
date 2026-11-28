import React, { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Cloud,
  FileDown,
  HardDrive,
  Layers,
  Leaf,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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
  driveConnected?: boolean;
}

const OPERATIONS_NAV_ITEMS: Array<{
  key: SectionKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Resumen General', icon: BarChart3 },
  { key: 'piles', label: 'Estado de Pilas', icon: Layers },
  { key: 'materials', label: 'Material Vegetal', icon: Leaf },
  { key: 'dispatch', label: 'Despachos', icon: Truck },
  { key: 'agenda', label: 'Agenda Entregas', icon: CalendarDays },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  syncState,
  projectId,
  driveConnected = false,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);

  const cloudStatusBadge =
    syncState === 'connected'
      ? { text: 'ACTIVO', cls: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300' }
      : syncState === 'syncing'
        ? { text: 'SYNC', cls: 'border-sky-400/50 bg-sky-500/15 text-sky-300' }
        : syncState === 'error'
          ? { text: 'ERROR', cls: 'border-red-400/50 bg-red-500/15 text-red-300' }
          : { text: 'LOCAL', cls: 'border-slate-500/50 bg-slate-500/20 text-slate-300' };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isCollapsed = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-[#0a2342] text-white border-r border-[#12325a] select-none">
        <div className="flex-1 overflow-y-auto">
          {/* Cabecera institucional */}
          <div className="flex items-start justify-between gap-2.5 px-4 pt-5 pb-4 border-b border-white/10">
            <div className={`flex items-center gap-3 min-w-0 ${isCollapsed ? 'justify-center w-full' : ''}`}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-xs overflow-hidden">
                <img
                  src="/assets/aistudio/logo_639f00ab.png"
                  alt="MG Consultores S.A.S"
                  className="h-full w-full object-contain"
                />
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <p className="text-sm font-bold tracking-wide uppercase text-white truncate">
                    COMPOST MG
                  </p>
                  <p className="text-[11px] text-slate-300 leading-tight mt-0.5">
                    Control y seguimiento de pilas de compostaje.
                  </p>
                </div>
              )}
            </div>

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              !isCollapsed && (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white shrink-0 cursor-pointer"
                  aria-label="Contraer menú"
                  title="Contraer menú"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          {isCollapsed && (
            <div className="px-3 pt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="rounded-lg border border-white/15 p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Expandir menú"
                title="Expandir menú"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Bloque 1: Gestión operativa */}
          <div className="px-3.5 pt-5 pb-4">
            {!isCollapsed && (
              <div className="flex items-center justify-between px-1 mb-3">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
                  GESTIÓN DE COMPOST
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide ${cloudStatusBadge.cls}`}
                >
                  {cloudStatusBadge.text}
                </span>
              </div>
            )}

            <nav className="space-y-2" aria-label="Navegación operativa">
              {OPERATIONS_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => {
                      onSelectSection(item.key);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                    } py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#e10000] text-white shadow-sm'
                        : 'bg-[#123056] text-slate-100 hover:bg-[#183b68]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-300'}`}
                      />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCollapsed && (
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bloque 2: Administración */}
          <div className="mx-3.5 border-t border-white/10 pt-4 pb-4">
            {!isCollapsed && (
              <p className="px-1 mb-2.5 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
                ADMINISTRACIÓN
              </p>
            )}

            <div className="space-y-1.5">
              <button
                type="button"
                title={isCollapsed ? 'Informes y Respaldo' : undefined}
                onClick={() => {
                  onSelectSection('reports');
                  onCloseMobile();
                }}
                className={`w-full flex items-center ${
                  isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                } py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                  activeSection === 'reports'
                    ? 'bg-[#e10000] text-white font-semibold shadow-sm'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <FileDown
                    className={`h-4 w-4 shrink-0 ${
                      activeSection === 'reports' ? 'text-white' : 'text-slate-300'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">Informes y Respaldo</span>}
                </span>
                {!isCollapsed && (
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 ${
                      activeSection === 'reports' ? 'text-white' : 'text-slate-400'
                    }`}
                  />
                )}
              </button>

              {!isCollapsed && (
                <div>
                  <button
                    type="button"
                    onClick={() => setConnectionsOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Cloud
                        className={`h-4 w-4 shrink-0 ${
                          syncState === 'connected' ? 'text-emerald-400' : 'text-slate-300'
                        }`}
                      />
                      <span className="truncate">Nube y Drive</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
                        connectionsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {connectionsOpen && (
                    <div className="mt-1 pl-3 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSection('reports');
                          onCloseMobile();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Cloud
                            className={`h-3.5 w-3.5 shrink-0 ${
                              syncState === 'connected'
                                ? 'text-emerald-400'
                                : syncState === 'error'
                                  ? 'text-red-400'
                                  : 'text-slate-300'
                            }`}
                          />
                          <span className="truncate">Nube Firestore</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide ${cloudStatusBadge.cls}`}
                        >
                          {cloudStatusBadge.text}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectSection('reports');
                          onCloseMobile();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <HardDrive
                            className={`h-3.5 w-3.5 shrink-0 ${
                              driveConnected ? 'text-emerald-400' : 'text-slate-300'
                            }`}
                          />
                          <span className="truncate">Google Drive</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide ${
                            driveConnected
                              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-500/50 bg-slate-500/20 text-slate-300'
                          }`}
                        >
                          {driveConnected ? 'ACTIVO' : 'LISTO'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Pie operativo sin cuentas de usuario */}
        <div className="px-4 py-3.5 border-t border-white/10">
          {isCollapsed ? (
            <div className="flex justify-center">
              <Cloud
                className={`h-4 w-4 ${
                  syncState === 'connected' ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-white truncate">
                Analista MTTO
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                {syncState === 'connected'
                  ? `Sincronizado${projectId ? ` · ${projectId}` : ''}`
                  : syncState === 'error'
                    ? 'Sin conexión nube (modo local)'
                    : 'Almacenamiento local'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ${
          collapsed ? 'w-20' : 'w-68'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">
            {renderSidebarContent(true)}
          </div>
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
