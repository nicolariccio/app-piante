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

/** Ritaglio quadrato centrale, ridotto a 224x224. */
async function pixel(file: Blob): Promise<Uint8ClampedArray> {
  const foto = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const lato = Math.min(foto.width, foto.height);
  const piccola = await createImageBitmap(foto, (foto.width - lato) / 2, (foto.height - lato) / 2, lato, lato, {
    resizeWidth: LATO,
    resizeHeight: LATO,
    resizeQuality: 'high',
  });
  const ctx = new OffscreenCanvas(LATO, LATO).getContext('2d')!;
  ctx.fillStyle = '#fff'; // le zone trasparenti dei PNG diventano bianche
  ctx.fillRect(0, 0, LATO, LATO);
  ctx.drawImage(piccola, 0, 0);
  foto.close();
  piccola.close();
  return ctx.getImageData(0, 0, LATO, LATO).data;
}

export async function riconosci(file: Blob): Promise<Candidato[]> {
  const [modello, rgba] = await Promise.all([caricaModello(), pixel(file)]);
  const input = new ort.Tensor('float32', normalizza(rgba), [1, 3, LATO, LATO]);
  const { image_embeds } = await modello.run({ pixel_values: input });
  return classifica(image_embeds.data as Float32Array, embeddings);
}
