import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { DailyRecord, Pile, VegetableMaterial } from '../types/compost';
import {
  calculateWeeksElapsed,
  getAvailableMaterialVolume,
  getAverageTemperature,
} from '../utils/compostMath';
import { getDexterResponse } from '../utils/dexterBrain';

interface DexterAssistantProps {
  piles: Pile[];
  materials: VegetableMaterial[];
  records: DailyRecord[];
}

interface ChatItem {
  id: string;
  sender: 'dexter' | 'user';
  text: string;
}

const QUICK_PROMPTS = [
  'Estado de pilas',
  'Material disponible',
  'Temperatura promedio',
  'Sugerencias de unión',
  '¿Cómo mejorar el compost?',
];

export const DexterAssistant: React.FC<DexterAssistantProps> = ({
  piles,
  materials,
  records,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'init',
      sender: 'dexter',
      text: 'Hola, soy DEXTER, tu asistente operativo de compostaje. Pregúntame por tus pilas, material vegetal, temperaturas, humedad, uniones o reportes.',
    },
  ]);

  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [mood, setMood] = useState<'happy' | 'neutral' | 'concerned'>('neutral');
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const systemAlert = useMemo(() => {
    const avgTemp = getAverageTemperature(piles, records);
    if (avgTemp > 75) {
      return `Temperatura promedio alta (${avgTemp}°C). Considera volteos más frecuentes.`;
    }
    const mature = piles.filter((p) => calculateWeeksElapsed(p.assemblyDate) >= 12).length;
    if (mature > 0) {
      return `${mature} pila(s) completaron 12 semanas y están listas para cosecha.`;
    }
    const available = getAvailableMaterialVolume(materials);
    if (available >= 180) {
      return `${available.toFixed(1)} m³ de material disponible listo para formar pila.`;
    }
    return null;
  }, [piles, materials, records]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!buttonRef.current) return;
      const rect = buttonRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      const norm = Math.min(dist / 120, 1);

      setEyeOffset({
        x: Math.cos(angle) * norm * 3.5,
        y: Math.sin(angle) * norm * 3.5,
      });

      if (dist < 160) setMood('happy');
      else if (dist > 380) setMood('concerned');
      else setMood('neutral');
    };

    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const sendMessage = (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text) return;

    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
    };
    const reply = getDexterResponse(text, piles, materials, records);
    const botMsg: ChatItem = {
      id: `d-${Date.now() + 1}`,
      sender: 'dexter',
      text: reply,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (!rawText) setInput('');
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Abrir asistente DEXTER"
        title={systemAlert || 'Asistente DEXTER'}
        className="fixed bottom-5 right-5 z-40 group cursor-pointer focus:outline-none"
      >
        <div className="dexter-float relative w-16 h-18 flex items-center justify-center">
          <div
            className="w-14 h-16 shadow-lg transition-transform duration-200 group-hover:scale-105 relative flex flex-col items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, #f97316 0%, #ea580c 55%, #c2410c 100%)',
              borderRadius: '50% 28% 50% 28%',
              clipPath:
                'polygon(50% 0%, 72% 14%, 88% 32%, 92% 52%, 86% 72%, 70% 88%, 50% 98%, 30% 88%, 14% 72%, 8% 52%, 12% 32%, 28% 14%)',
            }}
          >
            <div className="flex items-center gap-2.5 mt-1">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="w-3.5 h-3.5 rounded-full bg-slate-950 border border-white relative flex items-center justify-center"
                >
                  <div
                    className="w-1.5 h-1.5 rounded-full bg-white transition-transform duration-75"
                    style={{
                      transform: `translate(${eyeOffset.x}px, ${eyeOffset.y}px)`,
                    }}
                  />
                </div>
              ))}
            </div>
            <div
              className="mt-2 bg-slate-950 transition-all duration-200"
              style={{
                width: mood === 'happy' ? '16px' : mood === 'concerned' ? '14px' : '12px',
                height: mood === 'neutral' ? '2px' : '5px',
                borderRadius:
                  mood === 'happy'
                    ? '0 0 12px 12px'
                    : mood === 'concerned'
                      ? '12px 12px 0 0'
                      : '4px',
              }}
            />
          </div>

          {systemAlert && (
            <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-red-600 border-2 border-white" />
          )}
        </div>
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 w-[340px] sm:w-[390px] max-w-[calc(100vw-2.5rem)] bg-white border border-slate-200 rounded-xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-emerald-700 text-white flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Asistente DEXTER</h3>
              <p className="text-[11px] text-emerald-100">
                Consultor operativo de compostaje
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg hover:bg-emerald-800 cursor-pointer"
              aria-label="Cerrar asistente DEXTER"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {systemAlert && (
            <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
              {systemAlert}
            </div>
          )}

          <div className="h-72 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-3 py-2 border-t border-slate-200 bg-white flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Pregunta sobre tus pilas o compost..."
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            <button
              type="submit"
              className="p-2 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
              aria-label="Enviar mensaje"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
