import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import embeddings from './embeddings.json';
import { classifica, normalizza, type Candidato } from './ranking';

ort.env.wasm.wasmPaths = { wasm: wasmUrl };

const LATO = 224;
let sessione: Promise<ort.InferenceSession> | null = null;

function caricaModello(): Promise<ort.InferenceSession> {
  sessione ??= ort.InferenceSession.create(`${import.meta.env.BASE_URL}models/bioclip-vision.onnx`, {
    executionProviders: ['wasm'],
  }).catch((errore) => {
    sessione = null; // al prossimo tentativo si riprova
    throw errore;
  });
  return sessione;
}

type Sorgente = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

/** Disegna il quadrato centrale a 224x224 su un canvas normale, disponibile ovunque. */
function disegna(foto: Sorgente, larghezza: number, altezza: number): Uint8ClampedArray {
  const lato = Math.min(larghezza, altezza);
  const tela = document.createElement('canvas');
  tela.width = tela.height = LATO;
  const ctx = tela.getContext('2d')!;
  ctx.fillStyle = '#fff'; // le zone trasparenti dei PNG diventano bianche
  ctx.fillRect(0, 0, LATO, LATO);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(foto, (larghezza - lato) / 2, (altezza - lato) / 2, lato, lato, 0, 0, LATO, LATO);
  return ctx.getImageData(0, 0, LATO, LATO).data;
}

/** Via di riserva per i browser che non riescono con createImageBitmap. */
async function pixelDaImmagine(file: Blob): Promise<Uint8ClampedArray> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return disegna(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Ritaglio quadrato centrale, ridotto a 224x224. */
async function pixel(file: Blob): Promise<Uint8ClampedArray> {
  try {
    const foto = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const lato = Math.min(foto.width, foto.height);
    const piccola = await createImageBitmap(foto, (foto.width - lato) / 2, (foto.height - lato) / 2, lato, lato, {
      resizeWidth: LATO,
      resizeHeight: LATO,
      resizeQuality: 'high',
    });
    foto.close();
    const dati = disegna(piccola, piccola.width, piccola.height);
    piccola.close();
    return dati;
  } catch {
    return pixelDaImmagine(file);
  }
}

/** Errore con il passaggio in cui è avvenuto, per poterlo mostrare e correggere. */
export class ErroreAnalisi extends Error {
  constructor(
    readonly fase: 'foto' | 'modello' | 'analisi',
    causa: unknown,
  ) {
    super(causa instanceof Error ? `${causa.name}: ${causa.message}` : String(causa));
  }
}

async function inFase<T>(fase: ErroreAnalisi['fase'], lavoro: Promise<T>): Promise<T> {
  try {
    return await lavoro;
  } catch (causa) {
    throw new ErroreAnalisi(fase, causa);
  }
}

export async function riconosci(file: Blob): Promise<Candidato[]> {
  const [modello, rgba] = await Promise.all([inFase('modello', caricaModello()), inFase('foto', pixel(file))]);
  const input = new ort.Tensor('float32', normalizza(rgba), [1, 3, LATO, LATO]);
  const { image_embeds } = await inFase('analisi', modello.run({ pixel_values: input }));
  return classifica(image_embeds.data as Float32Array, embeddings);
}
