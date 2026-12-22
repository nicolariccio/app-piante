import type { Plant } from './types';

export const STAGIONI = ['primavera', 'estate', 'autunno', 'inverno'] as const;

/** Stagioni meteorologiche dell'emisfero nord: primavera = marzo-maggio, ecc. */
export function stagione(date: Date): number {
  return Math.floor(((date.getMonth() + 10) % 12) / 3);
}

export interface Consiglio {
  intervallo: number;
  stagione: (typeof STAGIONI)[number];
  /** Giorni che mancano; 0 = oggi. null se non si sa quando è stata annaffiata. */
  traGiorni: number | null;
  data: Date | null;
}

export function quandoAnnaffiare(plant: Plant, giorniFa: number | null, oggi = new Date()): Consiglio {
  const s = stagione(oggi);
  const intervallo = plant.giorni[s];
  const base = { intervallo, stagione: STAGIONI[s] };
  if (giorniFa === null) return { ...base, traGiorni: null, data: null };
  const traGiorni = Math.max(0, intervallo - giorniFa);
  // A mezzogiorno, così il cambio dell'ora legale non sposta il giorno.
  const data = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() + traGiorni, 12);
  return { ...base, traGiorni, data };
}
