import { DecompositionEntry } from '../types/compost';

export const WEEKS_TO_MATURATION = 12;
export const WEEKS_TO_DISPATCH = 9;
export const TURNOVER_TEMP_HIGH = 65;
export const TURNOVER_TEMP_LOW = 56;
export const MAX_PILE_VOLUME = 180;
export const AUTO_PILE_THRESHOLD = 180;
export const MATERIAL_SPREAD_REDUCTION = 0.5;
export const MAX_PHYSICAL_CAPACITY = 22;
export const COMPOST_DENSITY_KG_PER_M3 = 600;
export const MIN_MERGE_SUGGESTION_VOLUME = 160;

export const MATERIAL_ORIGINS = [
  'MG-MG',
  'MG-HA',
  'Casablanca',
  'Rio Frio',
  'Scarlett',
  'Jardines de Chia',
] as const;

export const HUMIDITY_PHASE_RANGES: Record<number, { min: number; max: number; mid: number }> = {
  1: { min: 1, max: 25, mid: 13 },
  2: { min: 26, max: 50, mid: 38 },
  3: { min: 51, max: 75, mid: 63 },
  4: { min: 76, max: 100, mid: 88 },
};

export const DECOMPOSITION_TABLE: DecompositionEntry[] = [
  {
    week: 0,
    volume: 1.0,
    reduction: 0,
    weeklyReduction: 0,
    phase: 'Fase Mesófila',
    phaseDescription:
      'Material fresco apilado. Los microorganismos mesófilos comienzan a descomponer los materiales más simples. La temperatura se mantiene entre 20-40°C.',
  },
  {
    week: 1,
    volume: 0.88,
    reduction: 12,
    weeklyReduction: 12,
    phase: 'Fase Mesófila',
    phaseDescription:
      'Material fresco apilado. Los microorganismos mesófilos comienzan a descomponer los materiales más simples. La temperatura se mantiene entre 20-40°C.',
  },
  {
    week: 2,
    volume: 0.76,
    reduction: 24,
    weeklyReduction: 12,
    phase: 'Fase Mesófila',
    phaseDescription:
      'Material fresco apilado. Los microorganismos mesófilos comienzan a descomponer los materiales más simples. La temperatura se mantiene entre 20-40°C.',
  },
  {
    week: 3,
    volume: 0.66,
    reduction: 34,
    weeklyReduction: 10,
    phase: 'Fase Termófila',
    phaseDescription:
      'La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura.',
  },
  {
    week: 4,
    volume: 0.57,
    reduction: 43,
    weeklyReduction: 9,
    phase: 'Fase Termófila',
    phaseDescription:
      'La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura.',
  },
  {
    week: 5,
    volume: 0.5,
    reduction: 50,
    weeklyReduction: 7,
    phase: 'Fase Termófila',
    phaseDescription:
      'La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura.',
  },
  {
    week: 6,
    volume: 0.44,
    reduction: 56,
    weeklyReduction: 6,
    phase: 'Fase Termófila',
    phaseDescription:
      'La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura.',
  },
  {
    week: 7,
    volume: 0.39,
    reduction: 61,
    weeklyReduction: 5,
    phase: 'Fase Termófila',
    phaseDescription:
      'La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura.',
  },
  {
    week: 8,
    volume: 0.35,
    reduction: 65,
    weeklyReduction: 4,
    phase: 'Fase Termófila',
    phaseDescription:
      'La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura.',
  },
  {
    week: 9,
    volume: 0.32,
    reduction: 68,
    weeklyReduction: 3,
    phase: 'Fase de Enfriamiento',
    phaseDescription:
      'La temperatura baja gradualmente a medida que la materia orgánica se degrada. Los microorganismos mesófilos regresan y comienzan a descomponer el material más complejo.',
  },
  {
    week: 10,
    volume: 0.3,
    reduction: 70,
    weeklyReduction: 2,
    phase: 'Fase de Enfriamiento',
    phaseDescription:
      'La temperatura baja gradualmente a medida que la materia orgánica se degrada. Los microorganismos mesófilos regresan y comienzan a descomponer el material más complejo.',
  },
  {
    week: 11,
    volume: 0.28,
    reduction: 72,
    weeklyReduction: 2,
    phase: 'Fase de Maduración',
    phaseDescription:
      'Esta fase dura más tiempo y es más lenta. La temperatura baja a niveles más bajos (35-40°C), y los organismos más lentos terminan de descomponer los componentes menos biodegradables hasta que el compost madura y se puede utilizar.',
  },
  {
    week: 12,
    volume: 0.278,
    reduction: 72.2,
    weeklyReduction: 0,
    phase: 'Fase de Maduración',
    phaseDescription:
      'Esta fase dura más tiempo y es más lenta. La temperatura baja a niveles más bajos (35-40°C), y los organismos más lentos terminan de descomponer los componentes menos biodegradables hasta que el compost madura y se puede utilizar.',
  },
];

export const DEXTER_COMPOST_KNOWLEDGE: Array<{ keywords: string[]; answer: string }> = [
  {
    keywords: ['que es el compost', 'qué es el compost', 'definicion compost', 'definición compost'],
    answer:
      'El compost es un abono orgánico que se obtiene de la descomposición controlada de residuos vegetales y animales. Es estable, libre de olores fuertes y mejora la estructura, aireación y capacidad de retención de agua del suelo.',
  },
  {
    keywords: ['para que sirve el compost', 'para qué sirve el compost', 'beneficios del compost'],
    answer:
      'El compost mejora la estructura del suelo, aumenta la materia orgánica, mejora la retención de agua, aporta nutrientes de manera gradual, reduce la erosión y ayuda a reciclar residuos agrícolas.',
  },
  {
    keywords: ['materiales permitidos', 'que materiales', 'qué materiales', 'que se puede compostar', 'que puedo compostar'],
    answer:
      'En compostaje agrícola se usan principalmente residuos vegetales (rastrojos, podas, hojas, restos de cosecha) y estiércoles bien manejados. Evita plásticos, metales, vidrio, piedras, químicos, aceites o residuos hospitalarios.',
  },
  {
    keywords: ['materiales prohibidos', 'no se puede compostar', 'que no debo compostar'],
    answer:
      'No se deben compostar plásticos, metales, vidrio, pilas, residuos hospitalarios, aceites usados, carnes, huesos grandes ni animales enfermos. Generan riesgos sanitarios o no se degradan adecuadamente.',
  },
  {
    keywords: ['relacion c/n', 'relación c/n', 'carbono nitrógeno', 'carbono nitrogeno', 'relación carbono', 'relacion carbono'],
    answer:
      'La relación carbono/nitrógeno (C/N) ideal para iniciar una pila está entre 25:1 y 35:1. Materiales ricos en carbono (paja, hojas secas, ramas) se combinan con materiales ricos en nitrógeno (restos verdes, estiércoles).',
  },
  {
    keywords: ['tamaño de la pila', 'tamaño pila', 'tamano pila', 'dimensiones pila'],
    answer:
      'En este sistema se trabaja con pilas operativas de 180 m³. Físicamente se recomiendan pilas de 1,5–2,5 m de alto y 2,5–3,5 m de ancho, con el largo según el espacio disponible.',
  },
  {
    keywords: ['donde ubicar la pila', 'ubicacion pila', 'ubicación pila'],
    answer:
      'La pila debe ubicarse en un sitio con buen drenaje, acceso a agua, piso firme compactado, ligera pendiente para escurrimientos controlados y sombra parcial si es posible.',
  },
  {
    keywords: ['cada cuanto', 'cada cuánto', 'frecuencia volteo', 'cuando voltear', 'cuándo voltear'],
    answer:
      'El volteo es más frecuente en fase termófila (semanas 2–8). Guía práctica: voltear cuando la temperatura supere 65 °C o el oxígeno baje de ~15 %. En general cada 7–10 días al inicio.',
  },
  {
    keywords: ['como voltear', 'cómo voltear', 'forma de voltear'],
    answer:
      'Al voltear, mezcla bien el material: lo exterior pasa al centro y viceversa. Rompe terrones grandes y verifica humedad: si está muy seco, humedece por capas; si está muy mojado, agrega material seco estructurante.',
  },
  {
    keywords: ['tiempo de compostaje', 'cuanto se demora', 'cuánto se demora', 'semanas compost', 'tiempo de maduracion', 'tiempo de maduración'],
    answer:
      'El modelo toma 12 semanas como referencia para maduración completa (0–2 mesófila, 3–8 termófila, 9–10 enfriamiento, 11–12 maduración), habilitando disponibilidad para despacho desde la semana 9.',
  },
  {
    keywords: ['fase mesofila', 'fase mesófila'],
    answer:
      'Fase mesófila (0–2 semanas): Temperaturas 20–40 °C. Se degradan compuestos simples, aumenta la actividad microbiana y la pila comienza a calentarse.',
  },
  {
    keywords: ['fase termofila', 'fase termófila'],
    answer:
      'Fase termófila (3–8 semanas): Temperaturas 45–65 °C. Se descomponen materiales complejos (celulosa, lignina) y se eliminan patógenos y semillas. Es clave controlar temperatura y volteos.',
  },
  {
    keywords: ['fase de enfriamiento', 'fase enfriamiento'],
    answer:
      'Fase de enfriamiento (9–10 semanas): La temperatura baja gradualmente, reaparecen microorganismos mesófilos y continúa la degradación de compuestos resistentes.',
  },
  {
    keywords: ['fase de maduracion', 'fase de maduración'],
    answer:
      'Fase de maduración (11–12+ semanas): La temperatura se estabiliza cerca de la ambiental y se forman sustancias húmicas estables. No agregues material fresco en esta etapa.',
  },
  {
    keywords: ['olor', 'huele mal', 'mal olor', 'olores'],
    answer:
      'Un compost bien manejado huele a tierra húmeda. Olores a podrido o amoniaco indican exceso de humedad, falta de oxígeno o exceso de nitrógeno. Solución: voltear para airear y añadir material estructurante seco.',
  },
  {
    keywords: ['humedad compost', 'humedad ideal', 'agua compost'],
    answer:
      'La humedad ideal está entre 50–60% (Fase 3). Al tomar un puñado debe sentirse como esponja bien exprimida, sin gotear agua.',
  },
  {
    keywords: ['moscas', 'insectos', 'roedores', 'plagas compost'],
    answer:
      'Las plagas aparecen por residuos frescos expuestos o exceso de humedad. Cubre los ingresos frescos con material seco, mantén buena aireación y evita charcos alrededor.',
  },
  {
    keywords: ['compost maduro', 'saber si esta maduro', 'saber si está maduro', 'esta listo el compost'],
    answer:
      'Un compost maduro huele a tierra de bosque, tiene color café oscuro uniforme, temperatura cercana a la ambiental y no recalienta al humedecerlo.',
  },
  {
    keywords: ['tamiz', 'cernido', 'tamizado', 'granulometría', 'granulometria'],
    answer:
      'El cernido permite obtener un compost fino y homogéneo usando mallas de 10–20 mm. El material grueso retenido puede reincorporarse a nuevas pilas como estructurante.',
  },
];
