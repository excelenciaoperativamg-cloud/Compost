import { DEXTER_COMPOST_KNOWLEDGE } from '../constants/compost';
import { DailyRecord, Pile, VegetableMaterial } from '../types/compost';
import {
  calculateCurrentVolume,
  calculateSystemEfficiency,
  calculateTotalVolume,
  calculateWeeksElapsed,
  generatePileMergeSuggestions,
  getAvailableMaterialVolume,
  getAverageTemperature,
  getDecompositionPercentage,
  getDecompositionPhase,
  getSiteOccupancy,
} from './compostMath';

export function getDexterResponse(
  message: string,
  piles: Pile[],
  materials: VegetableMaterial[],
  records: DailyRecord[]
): string {
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes('datos') || lowerMessage.includes('estadísticas') || lowerMessage.includes('estadisticas')) {
    const totalVolume = calculateTotalVolume(piles);
    const avgTemp = getAverageTemperature(piles, records);
    const efficiency = calculateSystemEfficiency(piles);
    return `Estadísticas actuales: ${piles.length} pilas activas, ${totalVolume.toFixed(1)} m³ en proceso, temperatura promedio ${avgTemp}°C y eficiencia operativa del ${efficiency}%.`;
  }

  if (lowerMessage.includes('pila') || lowerMessage.includes('pilas')) {
    const totalPiles = piles.length;
    const partialPiles = piles.filter((p) => p.isPartial).length;
    const maturePiles = piles.filter((p) => calculateWeeksElapsed(p.assemblyDate) >= 12).length;
    if (totalPiles === 0) {
      return 'No hay pilas registradas aún. Registra material vegetal o una pila existente para comenzar el seguimiento.';
    }
    const summary = piles
      .slice(0, 4)
      .map((p) => {
        const w = calculateWeeksElapsed(p.assemblyDate);
        const v = calculateCurrentVolume(p.initialVolume, p.assemblyDate);
        const d = getDecompositionPercentage(p.assemblyDate);
        return `Pila ${p.number}: ${v.toFixed(1)} m³, ${w} sem., ${getDecompositionPhase(w)} (${d}% desc.)`;
      })
      .join(' | ');
    return `Tienes ${totalPiles} pilas (${partialPiles} parciales, ${maturePiles} maduras). ${summary}`;
  }

  if (lowerMessage.includes('material') || lowerMessage.includes('volumen')) {
    const totalDesbrozado = materials.reduce((sum, m) => sum + m.spreadVolume, 0);
    const available = getAvailableMaterialVolume(materials);
    const used = Math.max(0, totalDesbrozado - available);
    return `Se han ingresado ${totalDesbrozado.toFixed(1)} m³ (desbrozado). ${used.toFixed(1)} m³ están asignados a pilas y ${available.toFixed(1)} m³ están disponibles.`;
  }

  if (lowerMessage.includes('temperatura') || lowerMessage.includes('calor')) {
    const avgTemp = getAverageTemperature(piles, records);
    return `La temperatura promedio registrada es ${avgTemp}°C (${records.length} registros). El rango termófilo óptimo es 55–65°C; si supera 65°C programa volteo para oxigenar.`;
  }

  if (lowerMessage.includes('mejorar') && lowerMessage.includes('compost')) {
    return 'Para optimizar el compost revisa 4 variables: (1) Temperatura 55–65°C, (2) Humedad en Fase 3 (50–60% como esponja exprimida), (3) Oxígeno >15% mediante volteos, y (4) Relación C/N equilibrada.';
  }

  if (lowerMessage.includes('compost') && lowerMessage.includes('seco')) {
    return 'Si el compost está seco, el proceso microbiano se ralentiza. Al voltear, humedece por capas hasta lograr textura de esponja exprimida sin escurrimiento.';
  }

  if (lowerMessage.includes('humedad') || lowerMessage.includes('agua')) {
    return 'La humedad ideal está en Fase 3 (51%–75%, objetivo 50–60%). Si baja a Fase 1–2 agrega agua al voltear; si sube a Fase 4 agrega material seco estructurante.';
  }

  if (lowerMessage.includes('oxígeno') || lowerMessage.includes('oxigeno') || lowerMessage.includes('aire')) {
    return 'Mantén el oxígeno entre 15% y 20% mediante volteos regulares cuando la temperatura supere 65°C o aparezcan olores anaeróbicos.';
  }

  const kbMatch = DEXTER_COMPOST_KNOWLEDGE.find((entry) =>
    entry.keywords.some((k) => lowerMessage.includes(k))
  );
  if (kbMatch) {
    return kbMatch.answer;
  }

  if (lowerMessage.includes('fase') || lowerMessage.includes('maduración') || lowerMessage.includes('maduracion')) {
    return 'Fases del proceso: Mesófila (0–2 sem.), Termófila (3–8 sem.), Enfriamiento (9–10 sem., habilita despacho desde semana 9) y Maduración (11–12 sem.).';
  }

  if (lowerMessage.includes('unir') || lowerMessage.includes('unión') || lowerMessage.includes('union') || lowerMessage.includes('sugerencia')) {
    const suggestions = generatePileMergeSuggestions(piles);
    if (suggestions.length > 0) {
      return `Hay ${suggestions.length} sugerencia(s) automática(s) de unión disponibles en la sección Estado de Pilas para liberar espacio físico.`;
    }
    return 'No hay sugerencias automáticas de unión en este momento, pero siempre puedes realizar una unión manual de 2 o 3 pilas.';
  }

  if (lowerMessage.includes('capacidad') || lowerMessage.includes('espacio')) {
    const occupancy = getSiteOccupancy(piles);
    return `Ocupación física del sitio: ${occupancy.current} de ${occupancy.max} pilas (${occupancy.percentage}%). Espacios disponibles: ${occupancy.available}.`;
  }

  if (lowerMessage.includes('reporte') || lowerMessage.includes('informe') || lowerMessage.includes('pdf')) {
    return 'En la sección Informes y Respaldo puedes generar reportes PDF filtrados por finca y período, incluir las gráficas estadísticas y exportar respaldos JSON.';
  }

  if (lowerMessage.includes('hola') || lowerMessage.includes('saludo')) {
    return 'Hola, soy DEXTER, tu asistente operativo de compostaje. Pregúntame por el estado de tus pilas, material vegetal, temperaturas, uniones o buenas prácticas.';
  }

  return 'Puedo ayudarte con el estado de pilas, material vegetal, temperaturas, humedad, oxígeno, fases de maduración, sugerencias de unión, capacidad física y reportes PDF.';
}
