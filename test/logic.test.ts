import { describe, expect, it } from 'vitest';
import embeddings from '../src/embeddings.json';
import plants from '../src/plants.json';
import { classifica, normalizza } from '../src/ranking';
import { quandoAnnaffiare, stagione } from '../src/watering';

const basilico = plants.find((p) => p.id === 'basilico')!;

describe('stagione', () => {
  it('segue le stagioni meteorologiche', () => {
    const nomi = Array.from({ length: 12 }, (_, m) => stagione(new Date(2026, m, 1)));
    expect(nomi).toEqual([3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3]);
  });
});

describe('quandoAnnaffiare', () => {
  const luglio = new Date(2026, 6, 31);

  it('conta i giorni che mancano, anche a cavallo di mese', () => {
    const c = quandoAnnaffiare(basilico, 0, luglio);
    expect(c.traGiorni).toBe(1);
    expect([c.data!.getMonth(), c.data!.getDate()]).toEqual([7, 1]);
  });

  it('dice oggi se è passato l’intervallo', () => {
    expect(quandoAnnaffiare(basilico, 14, luglio).traGiorni).toBe(0);
  });

  it('non inventa una data se non si sa quando è stata bagnata', () => {
    expect(quandoAnnaffiare(basilico, null, luglio).data).toBeNull();
  });

  it('dirada in inverno', () => {
    expect(quandoAnnaffiare(basilico, 0, new Date(2026, 11, 22)).intervallo).toBe(5);
  });
});

describe('riconoscimento', () => {
  it('mette in testa la pianta col vettore più vicino', () => {
    const r = classifica([0, 2], { a: [[1, 0]], b: [[1, 0], [0, 1]] });
    expect(r[0]).toEqual({ id: 'b', somiglianza: 1 });
  });

  it('separa i canali colore', () => {
    const t = normalizza(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]));
    expect(t).toHaveLength(6);
    expect(t[0]).toBeGreaterThan(t[1]);
    expect(t[3]).toBeGreaterThan(t[2]);
  });
});

describe('dati', () => {
  it('ogni pianta ha quattro intervalli e i suoi vettori', () => {
    expect(Object.keys(embeddings).sort()).toEqual(plants.map((p) => p.id).sort());
    for (const p of plants) {
      expect(p.giorni).toHaveLength(4);
      expect(p.giorni.every((g) => Number.isInteger(g) && g > 0)).toBe(true);
    }
  });
});
