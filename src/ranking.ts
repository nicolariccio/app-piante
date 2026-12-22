/** Sotto questa somiglianza la foto non viene considerata riconoscibile (vedi README). */
export const SOGLIA = 0.25;

export interface Candidato {
  id: string;
  somiglianza: number;
}

/** Ordina le piante per somiglianza coseno; per ognuna vale il suo vettore migliore. */
export function classifica(foto: ArrayLike<number>, riferimenti: Record<string, number[][]>): Candidato[] {
  const norma = Math.hypot(...Array.from(foto)) || 1;
  return Object.entries(riferimenti)
    .map(([id, vettori]) => ({
      id,
      somiglianza: Math.max(...vettori.map((v) => v.reduce((tot, x, i) => tot + x * foto[i], 0) / norma)),
    }))
    .sort((a, b) => b.somiglianza - a.somiglianza);
}

const MEDIA = [0.48145466, 0.4578275, 0.40821073];
const DEV = [0.26862954, 0.26130258, 0.27577711];

/** Da pixel RGBA a tensore CHW normalizzato come si aspetta il modello. */
export function normalizza(rgba: Uint8ClampedArray): Float32Array {
  const n = rgba.length / 4;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) out[c * n + i] = (rgba[i * 4 + c] / 255 - MEDIA[c]) / DEV[c];
  }
  return out;
}
