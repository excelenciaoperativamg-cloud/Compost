import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  HUMIDITY_PHASE_RANGES,
  MATERIAL_ORIGINS,
  MAX_PILE_VOLUME,
} from '../constants/compost';
import {
  CompostInventory,
  CompostSale,
  DailyRecord,
  DeliverySchedule,
  Pile,
} from '../types/compost';
import {
  addDaysToISO,
  calculateSpreadVolume,
  getDecompositionPhase,
  getTodayISO,
  getVolumeReductionFactor,
  shouldTurnover,
} from '../utils/compostMath';
import {
  FilteredReportType,
  ReportFilterOptions,
  ReportPeriod,
} from '../utils/pdfReports';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`bg-white border border-slate-200 rounded-xl w-full ${maxWidth} shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col`}
      >
        <div className="px-6 py-4 bg-emerald-700 text-white flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-emerald-800 cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

/* 1. Ingreso Material Vegetal */
interface MaterialFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    origin: string;
    date: string;
    remolqueVolume: number;
    observations: string;
  }) => void;
}

export const MaterialFormModal: React.FC<MaterialFormModalProps> = ({
  open,
  onClose,
  onSubmit,
}) => {
  const [originSelection, setOriginSelection] = useState('');
  const [originOther, setOriginOther] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [remolqueVolume, setRemolqueVolume] = useState('');
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setOriginSelection('');
      setOriginOther('');
      setDate(getTodayISO());
      setRemolqueVolume('');
      setObservations('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const parsedRemolque = parseFloat(remolqueVolume);
  const spreadVolume =
    !Number.isNaN(parsedRemolque) && parsedRemolque > 0
      ? calculateSpreadVolume(parsedRemolque)
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const origin = originSelection === 'Otro' ? originOther.trim() : originSelection.trim();
    if (!origin) {
      setError('Debe seleccionar o especificar el origen del material.');
      return;
    }
    if (Number.isNaN(parsedRemolque) || parsedRemolque <= 0) {
      setError('El volumen del remolque debe ser mayor a 0 m³.');
      return;
    }
    onSubmit({
      origin,
      date,
      remolqueVolume: parsedRemolque,
      observations: observations.trim(),
    });
    onClose();
  };

  return (
    <ModalShell title="Registro de Material Vegetal" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Origen del Material
          </label>
          <select
            required
            value={originSelection}
            onChange={(e) => setOriginSelection(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">-- Seleccione el origen --</option>
            {MATERIAL_ORIGINS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
            <option value="Otro">Otro</option>
          </select>
        </div>

        {originSelection === 'Otro' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Especifique el otro origen
            </label>
            <input
              type="text"
              required
              value={originOther}
              onChange={(e) => setOriginOther(e.target.value)}
              placeholder="Ej: Hacienda San José"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fecha de Ingreso
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Volumen en Remolque (m³)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={remolqueVolume}
              onChange={(e) => setRemolqueVolume(e.target.value)}
              placeholder="Ej: 25.5"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-700">
              Volumen después de Desbrozar (50%)
            </p>
            <p className="text-[11px] text-slate-500">
              Se distribuye automáticamente en pilas parciales o nuevas pilas de {MAX_PILE_VOLUME} m³
            </p>
          </div>
          <span className="text-lg font-bold font-mono tabular-nums text-emerald-700">
            {spreadVolume.toFixed(1)} m³
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Observaciones (Opcional)
          </label>
          <textarea
            rows={3}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Notas sobre el material, calidad, estado..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Registrar Material
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 2. Registro Diario */
interface DailyRecordModalProps {
  open: boolean;
  piles: Pile[];
  existingRecords: DailyRecord[];
  onClose: () => void;
  onSubmit: (record: Omit<DailyRecord, 'createdAt' | 'updatedAt'>, isUpdate: boolean) => void;
}

export const DailyRecordModal: React.FC<DailyRecordModalProps> = ({
  open,
  piles,
  existingRecords,
  onClose,
  onSubmit,
}) => {
  const [pileNumber, setPileNumber] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [temperature, setTemperature] = useState('');
  const [oxygen, setOxygen] = useState('');
  const [humidityPhase, setHumidityPhase] = useState('');
  const [probioBalance, setProbioBalance] = useState('0');
  const [turnover, setTurnover] = useState<'si' | 'no'>('no');
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPileNumber(piles[0]?.number || '');
      setDate(getTodayISO());
      setTemperature('');
      setOxygen('');
      setHumidityPhase('');
      setProbioBalance('0');
      setTurnover('no');
      setObservations('');
      setError(null);
    }
  }, [open, piles]);

  if (!open) return null;

  const parsedTemp = parseFloat(temperature);
  const turnoverRec = !Number.isNaN(parsedTemp) ? shouldTurnover(parsedTemp) : null;
  const duplicateExists = existingRecords.some(
    (r) => r.pileNumber === pileNumber && r.date === date
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pile = piles.find((p) => p.number === pileNumber);
    if (!pile) {
      setError('Seleccione una pila válida.');
      return;
    }
    if (new Date(date) < new Date(pile.assemblyDate)) {
      setError('La fecha del registro no puede ser anterior a la fecha de armado de la pila.');
      return;
    }
    const phase = parseInt(humidityPhase, 10);
    if (![1, 2, 3, 4].includes(phase)) {
      setError('Debe seleccionar una fase de humedad (1 a 4).');
      return;
    }
    if (Number.isNaN(parsedTemp)) {
      setError('Ingrese una temperatura válida.');
      return;
    }

    onSubmit(
      {
        pileId: pile.id,
        pileNumber,
        date,
        temperature: parsedTemp,
        oxygen: parseFloat(oxygen) || 0,
        humidity: HUMIDITY_PHASE_RANGES[phase].mid,
        humidityPhase: phase,
        probioBalance: parseFloat(probioBalance) || 0,
        turnover,
        observations: observations.trim(),
      },
      duplicateExists
    );
    onClose();
  };

  return (
    <ModalShell title="Registro Diario de Monitoreo" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {duplicateExists && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            Ya existe un registro para esta pila en la fecha seleccionada; al guardar se actualizará.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Seleccionar Pila
            </label>
            <select
              required
              value={pileNumber}
              onChange={(e) => setPileNumber(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">-- Seleccione una pila --</option>
              {piles.map((p) => (
                <option key={p.number} value={p.number}>
                  {p.number} (Armada: {p.assemblyDate})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fecha del Registro
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Temperatura (°C)
            </label>
            <input
              type="number"
              step="0.1"
              required
              value={temperature}
              onChange={(e) => setTemperature(e.target.value)}
              placeholder="Ej: 68.5"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Oxígeno (%)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              required
              value={oxygen}
              onChange={(e) => setOxygen(e.target.value)}
              placeholder="Ej: 15.2"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        {turnoverRec && (
          <div
            className={`p-3 rounded-lg border text-xs font-medium ${
              turnoverRec.should === true
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : turnoverRec.should === false
                  ? 'bg-blue-50 border-blue-200 text-blue-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            Recomendación: {turnoverRec.reason}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Humedad (Fase)
            </label>
            <select
              required
              value={humidityPhase}
              onChange={(e) => setHumidityPhase(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">-- Seleccione fase --</option>
              <option value="1">Fase 1 (1% – 25%)</option>
              <option value="2">Fase 2 (26% – 50%)</option>
              <option value="3">Fase 3 (51% – 75%)</option>
              <option value="4">Fase 4 (76% – 100%)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bacterias (L)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={probioBalance}
              onChange={(e) => setProbioBalance(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            ¿Se realizó el volteo?
          </label>
          <div className="flex items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="turnover"
                value="si"
                checked={turnover === 'si'}
                onChange={() => setTurnover('si')}
              />
              Sí
            </label>
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="turnover"
                value="no"
                checked={turnover === 'no'}
                onChange={() => setTurnover('no')}
              />
              No
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Observaciones (Opcional)
          </label>
          <textarea
            rows={2}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Notas sobre el estado del compost..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Guardar Registro
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 3. Pila Existente */
interface ExistingPileModalProps {
  open: boolean;
  existingPiles: Pile[];
  onClose: () => void;
  onSubmit: (data: {
    pileNumber: string;
    currentVolume: number;
    weeks: number;
    assemblyDate: string;
    temperature: number;
    oxygen: number;
    humidity: number;
    observations: string;
  }) => void;
}

export const ExistingPileModal: React.FC<ExistingPileModalProps> = ({
  open,
  existingPiles,
  onClose,
  onSubmit,
}) => {
  const [pileNumber, setPileNumber] = useState('');
  const [currentVolume, setCurrentVolume] = useState(String(MAX_PILE_VOLUME));
  const [weeks, setWeeks] = useState('8');
  const [assemblyDate, setAssemblyDate] = useState(() => addDaysToISO(getTodayISO(), -56));
  const [temperature, setTemperature] = useState('');
  const [oxygen, setOxygen] = useState('');
  const [humidity, setHumidity] = useState('');
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPileNumber('');
      setCurrentVolume(String(MAX_PILE_VOLUME));
      setWeeks('8');
      setAssemblyDate(addDaysToISO(getTodayISO(), -56));
      setTemperature('');
      setOxygen('');
      setHumidity('');
      setObservations('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const parsedWeeks = parseInt(weeks, 10) || 0;
  const parsedVol = parseFloat(currentVolume) || 0;
  const factor = getVolumeReductionFactor(parsedWeeks);
  const inferredInitial = factor > 0 ? parsedVol / factor : parsedVol;
  const reductionPct =
    inferredInitial > 0 ? ((inferredInitial - parsedVol) / inferredInitial) * 100 : 0;

  const handleWeeksChange = (val: string) => {
    setWeeks(val);
    const w = parseInt(val, 10);
    if (!Number.isNaN(w) && w >= 0) {
      setAssemblyDate(addDaysToISO(getTodayISO(), -(w * 7)));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = pileNumber.trim();
    if (!num) {
      setError('Ingrese el número o código de la pila.');
      return;
    }
    if (existingPiles.some((p) => p.number === num)) {
      setError('Ya existe una pila con ese número.');
      return;
    }
    if (parsedVol <= 0 || parsedVol > MAX_PILE_VOLUME) {
      setError(`El volumen actual debe estar entre 0.1 y ${MAX_PILE_VOLUME} m³.`);
      return;
    }
    if (parsedWeeks < 0 || parsedWeeks > 24) {
      setError('Las semanas de maduración deben estar entre 0 y 24.');
      return;
    }
    onSubmit({
      pileNumber: num,
      currentVolume: parsedVol,
      weeks: parsedWeeks,
      assemblyDate,
      temperature: parseFloat(temperature),
      oxygen: parseFloat(oxygen),
      humidity: parseFloat(humidity),
      observations: observations.trim(),
    });
    onClose();
  };

  return (
    <ModalShell title="Registrar Pila Existente" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Número de Pila
            </label>
            <input
              type="text"
              required
              value={pileNumber}
              onChange={(e) => setPileNumber(e.target.value)}
              placeholder="Ej: MAN-001"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Volumen Actual (m³)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              max={MAX_PILE_VOLUME}
              required
              value={currentVolume}
              onChange={(e) => setCurrentVolume(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Semanas de Maduración
            </label>
            <input
              type="number"
              min="0"
              max="24"
              required
              value={weeks}
              onChange={(e) => handleWeeksChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fecha de Armado (calculada)
            </label>
            <input
              type="date"
              required
              value={assemblyDate}
              onChange={(e) => setAssemblyDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Volumen inicial estimado</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {inferredInitial.toFixed(1)} m³
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Fase actual · Reducción</span>
            <span className="font-medium text-slate-800">
              {getDecompositionPhase(parsedWeeks)} · {reductionPct.toFixed(1)}%
            </span>
          </div>
          {parsedWeeks >= 12 && (
            <p className="text-amber-700 pt-1">
              Esta pila ya completó el ciclo de 12 semanas de maduración.
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Temp. (°C)</label>
            <input
              type="number"
              step="0.1"
              required
              value={temperature}
              onChange={(e) => setTemperature(e.target.value)}
              placeholder="68.5"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Oxígeno (%)</label>
            <input
              type="number"
              step="0.1"
              required
              value={oxygen}
              onChange={(e) => setOxygen(e.target.value)}
              placeholder="15.2"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Humedad (%)</label>
            <input
              type="number"
              step="0.1"
              required
              value={humidity}
              onChange={(e) => setHumidity(e.target.value)}
              placeholder="62.0"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones</label>
          <textarea
            rows={2}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Registrar Pila
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 4. Registrar Despacho */
interface CompostSaleModalProps {
  open: boolean;
  inventory: CompostInventory;
  onClose: () => void;
  onSubmit: (data: {
    compostType: 'granel' | 'cernido';
    volume: number;
    customerName: string;
    customerContact: string;
    date: string;
    observations: string;
  }) => void;
}

export const CompostSaleModal: React.FC<CompostSaleModalProps> = ({
  open,
  inventory,
  onClose,
  onSubmit,
}) => {
  const [compostType, setCompostType] = useState<'granel' | 'cernido'>('granel');
  const [volume, setVolume] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCompostType('granel');
      setVolume('');
      setCustomerName('');
      setCustomerContact('');
      setDate(getTodayISO());
      setObservations('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const available = compostType === 'granel' ? inventory.bulk : inventory.sifted;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const vol = parseFloat(volume);
    if (Number.isNaN(vol) || vol <= 0) {
      setError('El volumen debe ser mayor a 0 m³.');
      return;
    }
    if (vol > available) {
      setError(
        `No hay suficiente compost ${compostType}. Disponible: ${available.toFixed(1)} m³.`
      );
      return;
    }
    if (!customerName.trim()) {
      setError('Ingrese el nombre del cliente o receptor.');
      return;
    }
    onSubmit({
      compostType,
      volume: vol,
      customerName: customerName.trim(),
      customerContact: customerContact.trim(),
      date,
      observations: observations.trim(),
    });
    onClose();
  };

  return (
    <ModalShell title="Registrar Despacho (Donativo)" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipo de Compost
            </label>
            <select
              value={compostType}
              onChange={(e) => setCompostType(e.target.value as 'granel' | 'cernido')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="granel">Granel ({inventory.bulk.toFixed(1)} m³ disp.)</option>
              <option value="cernido">Cernido ({inventory.sifted.toFixed(1)} m³ disp.)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Volumen (m³)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cliente / Receptor
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Contacto</label>
            <input
              type="text"
              value={customerContact}
              onChange={(e) => setCustomerContact(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones</label>
          <textarea
            rows={2}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Registrar Despacho
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 5. Cernido */
interface SiftingModalProps {
  open: boolean;
  bulkAvailable: number;
  onClose: () => void;
  onSubmit: (data: { volume: number; date: string; observations: string }) => void;
}

export const SiftingModal: React.FC<SiftingModalProps> = ({
  open,
  bulkAvailable,
  onClose,
  onSubmit,
}) => {
  const [volume, setVolume] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setVolume('');
      setDate(getTodayISO());
      setObservations('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const parsedVol = parseFloat(volume) || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedVol <= 0) {
      setError('Ingresa una cantidad válida para cernido.');
      return;
    }
    if (parsedVol > bulkAvailable) {
      setError(`No hay suficiente compost a granel (${bulkAvailable.toFixed(1)} m³ disp.).`);
      return;
    }
    onSubmit({ volume: parsedVol, date, observations: observations.trim() });
    onClose();
  };

  return (
    <ModalShell title="Procesar Cernido desde Granel" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Granel a Cernir (m³) · Máx. disponible: {bulkAvailable.toFixed(1)} m³
          </label>
          <input
            type="number"
            step="0.1"
            min="0.1"
            max={bulkAvailable}
            required
            value={volume}
            onChange={(e) => setVolume(e.target.value)}
            placeholder="Ej: 10.5"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
          />
          <p className="text-xs text-slate-500 mt-1">
            El cernido se registra 1:1 sin pérdida: {parsedVol.toFixed(1)} m³ granel →{' '}
            {parsedVol.toFixed(1)} m³ cernido.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha de Cernido</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones</label>
          <textarea
            rows={2}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Procesar Cernido
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 6. Inventario y Eliminaciones */
interface CompostInventoryModalProps {
  open: boolean;
  inventory: CompostInventory;
  sales: CompostSale[];
  onClose: () => void;
  onEliminate: (data: {
    type: 'bulk' | 'sifted';
    volume: number;
    reason: string;
    observations: string;
  }) => void;
}

export const CompostInventoryModal: React.FC<CompostInventoryModalProps> = ({
  open,
  inventory,
  sales,
  onClose,
  onEliminate,
}) => {
  const [type, setType] = useState<'bulk' | 'sifted'>('bulk');
  const [volume, setVolume] = useState('');
  const [reason, setReason] = useState('waste');
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setType('bulk');
      setVolume('');
      setReason('waste');
      setObservations('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const totalDispatched = sales
    .filter((s) => s.type === 'despacho')
    .reduce((sum, s) => sum + (s.volume || 0), 0);

  const handleEliminate = (e: React.FormEvent) => {
    e.preventDefault();
    const vol = parseFloat(volume);
    const max = type === 'bulk' ? inventory.bulk : inventory.sifted;
    if (Number.isNaN(vol) || vol <= 0) {
      setError('Ingresa una cantidad válida mayor a 0.');
      return;
    }
    if (vol > max) {
      setError(`Solo hay ${max.toFixed(1)} m³ disponibles en esta categoría.`);
      return;
    }
    if (!observations.trim()) {
      setError('Describe el motivo de la eliminación.');
      return;
    }
    onEliminate({ type, volume: vol, reason, observations: observations.trim() });
    onClose();
  };

  return (
    <ModalShell title="Inventario y Ajustes de Compost" onClose={onClose}>
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Granel</p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900">
              {inventory.bulk.toFixed(1)} m³
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Cernido</p>
            <p className="text-base font-bold font-mono tabular-nums text-emerald-700">
              {inventory.sifted.toFixed(1)} m³
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Despachado</p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900">
              {totalDispatched.toFixed(1)} m³
            </p>
          </div>
        </div>

        <form onSubmit={handleEliminate} className="space-y-4 pt-4 border-t border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Eliminar / Ajustar Inventario</h3>
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'bulk' | 'sifted')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="bulk">Granel ({inventory.bulk.toFixed(1)} m³)</option>
                <option value="sifted">Cernido ({inventory.sifted.toFixed(1)} m³)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cantidad a Eliminar (m³)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Motivo</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="waste">Desecho / Residuo</option>
              <option value="loss">Pérdida por deterioro</option>
              <option value="correction">Corrección de inventario</option>
              <option value="other">Otro</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones</label>
            <textarea
              rows={2}
              required
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Describe el motivo de la eliminación..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 cursor-pointer"
            >
              Eliminar Cantidad
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

/* 7. Programar Entrega */
interface ScheduleDeliveryModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    customer: string;
    contact: string;
    date: string;
    plannedVolume: number;
    notes: string;
  }) => void;
}

export const ScheduleDeliveryModal: React.FC<ScheduleDeliveryModalProps> = ({
  open,
  onClose,
  onSubmit,
}) => {
  const [customer, setCustomer] = useState('');
  const [contact, setContact] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [plannedVolume, setPlannedVolume] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setCustomer('');
      setContact('');
      setDate(getTodayISO());
      setPlannedVolume('');
      setNotes('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const vol = parseFloat(plannedVolume);
    if (!customer.trim() || !date || Number.isNaN(vol) || vol <= 0) return;
    onSubmit({
      customer: customer.trim(),
      contact: contact.trim(),
      date,
      plannedVolume: vol,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <ModalShell title="Programar Entrega (Cernido)" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Cliente</label>
            <input
              type="text"
              required
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Contacto</label>
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fecha de Entrega
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Volumen Programado (m³)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={plannedVolume}
              onChange={(e) => setPlannedVolume(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Guardar Programación
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 8. Entrega Parcial */
interface PartialDeliveryModalProps {
  schedule: DeliverySchedule | null;
  siftedAvailable: number;
  onClose: () => void;
  onSubmit: (scheduleId: string, data: { date: string; volume: number; notes: string }) => void;
}

export const PartialDeliveryModal: React.FC<PartialDeliveryModalProps> = ({
  schedule,
  siftedAvailable,
  onClose,
  onSubmit,
}) => {
  const [date, setDate] = useState(getTodayISO());
  const [volume, setVolume] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (schedule) {
      setDate(getTodayISO());
      setVolume('');
      setNotes('');
      setError(null);
    }
  }, [schedule]);

  if (!schedule) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const vol = parseFloat(volume);
    if (Number.isNaN(vol) || vol <= 0) {
      setError('Ingresa un volumen válido.');
      return;
    }
    if (vol > schedule.remainingVolume + 1e-6) {
      setError(`El volumen excede lo restante (${schedule.remainingVolume.toFixed(1)} m³).`);
      return;
    }
    if (vol > siftedAvailable + 1e-6) {
      setError(`No hay suficiente cernido disponible (${siftedAvailable.toFixed(1)} m³).`);
      return;
    }
    onSubmit(schedule.id, { date, volume: vol, notes: notes.trim() });
    onClose();
  };

  return (
    <ModalShell title={`Entrega Parcial · ${schedule.customer}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Programado</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {schedule.plannedVolume.toFixed(1)} m³
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Entregado</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {schedule.deliveredVolume.toFixed(1)} m³
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Restante</p>
            <p className="text-sm font-bold font-mono tabular-nums text-amber-700">
              {schedule.remainingVolume.toFixed(1)} m³
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Volumen a Entregar (m³)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Cernido disponible: {siftedAvailable.toFixed(1)} m³
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Registrar Parcial
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 9. Filtros de Informe PDF */
interface ReportFiltersModalProps {
  open: boolean;
  onClose: () => void;
  onGenerate: (options: ReportFilterOptions) => void;
}

export const ReportFiltersModal: React.FC<ReportFiltersModalProps> = ({
  open,
  onClose,
  onGenerate,
}) => {
  const [reportType, setReportType] = useState<FilteredReportType>('resumen_general');
  const [selectedFinca, setSelectedFinca] = useState('');
  const [periodo, setPeriodo] = useState<ReportPeriod>('ultimo_mes');
  const [fechaInicio, setFechaInicio] = useState(() => addDaysToISO(getTodayISO(), -30));
  const [fechaFin, setFechaFin] = useState(getTodayISO());
  const [incluirGraficos, setIncluirGraficos] = useState(true);
  const [incluirDetalles, setIncluirDetalles] = useState(true);

  if (!open) return null;

  const showFinca = reportType.includes('finca');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerate({
      reportType,
      selectedFinca,
      fechaInicio,
      fechaFin,
      periodo,
      incluirGraficos,
      incluirDetalles,
    });
    onClose();
  };

  return (
    <ModalShell title="Filtros de Informe PDF" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Tipo de Informe
          </label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as FilteredReportType)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="remolques_por_finca">Cantidad de Remolques por Finca</option>
            <option value="volumen_por_finca">Volumen por Finca</option>
            <option value="remolques_por_fecha">Remolques por Fecha</option>
            <option value="volumen_por_fecha">Volumen por Fecha</option>
            <option value="resumen_general">Resumen General</option>
            <option value="analisis_completo">Análisis Completo</option>
          </select>
        </div>

        {showFinca && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Finca Específica
            </label>
            <select
              value={selectedFinca}
              onChange={(e) => setSelectedFinca(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">-- Todas las fincas --</option>
              {MATERIAL_ORIGINS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Período</label>
          <select
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as ReportPeriod)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="ultima_semana">Última Semana</option>
            <option value="ultimo_mes">Último Mes</option>
            <option value="ultimos_3_meses">Últimos 3 Meses</option>
            <option value="ultimo_ano">Último Año</option>
            <option value="personalizado">Personalizado</option>
          </select>
        </div>

        {periodo === 'personalizado' && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fecha Inicio
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha Fin</label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={incluirGraficos}
              onChange={(e) => setIncluirGraficos(e.target.checked)}
            />
            Incluir Gráficas Estadísticas en el PDF
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={incluirDetalles}
              onChange={(e) => setIncluirDetalles(e.target.checked)}
            />
            Incluir Detalle por Registro de Material
          </label>
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer"
          >
            Generar PDF
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
