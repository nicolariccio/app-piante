// Scarica una sola volta l'encoder di immagini BioCLIP (MIT) in public/models/.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const REV = 'ca2ac3d62d33c341c3b97ea638428c9bb8f4e195';
const URL_ = `https://huggingface.co/TomHarteveld/bioclip-vision-onnx/resolve/${REV}/onnx/vision_model_quantized.onnx`;
const SHA256 = '17dc72c40875d003caafb2c2d7c7805d5b118dd3a2080b4b661b47c333a0ffe1';
const DEST = new URL('../public/models/bioclip-vision.onnx', import.meta.url);

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

if (existsSync(DEST) && sha(await readFile(DEST)) === SHA256) process.exit(0);

console.log('Scarico il modello (circa 90 MB, solo la prima volta)...');
const res = await fetch(URL_);
if (!res.ok) throw new Error(`Download fallito: HTTP ${res.status}`);
const buf = Buffer.from(await res.arrayBuffer());
if (sha(buf) !== SHA256) throw new Error('Il file scaricato non corrisponde a quello atteso');
await mkdir(new URL('.', DEST), { recursive: true });
const tmp = new URL(DEST.href + '.tmp');
await writeFile(tmp, buf);
await rename(tmp, DEST);
console.log('Modello pronto.');
