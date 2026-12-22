"""Calcola i vettori di testo BioCLIP per le piante di src/plants.json.

Va rieseguito solo quando cambia l'elenco:
    pip install torch open_clip_torch && python tools/build_embeddings.py
"""
import json
from pathlib import Path

import open_clip
import torch

ROOT = Path(__file__).resolve().parent.parent
MODEL = "hf-hub:imageomics/bioclip"
TEMPLATES = ["a photo of {s}.", "a photo of Plantae {f} {s}.", "a photo of a {s} plant in a pot."]

model, _, _ = open_clip.create_model_and_transforms(MODEL)
tokenizer = open_clip.get_tokenizer(MODEL)
model.eval()

out = {}
with torch.no_grad():
    for p in json.loads((ROOT / "src/plants.json").read_text()):
        vectors = []
        # Un vettore per ogni nome: in riconoscimento vale il migliore.
        for name in p.get("nomiModello", [p["scientifico"]]):
            texts = [t.format(s=name, f=p["famiglia"]) for t in TEMPLATES]
            e = model.encode_text(tokenizer(texts))
            e = (e / e.norm(dim=-1, keepdim=True)).mean(0)
            vectors.append([round(x, 5) for x in (e / e.norm()).tolist()])
        out[p["id"]] = vectors

(ROOT / "src/embeddings.json").write_text(json.dumps(out, separators=(",", ":")))
print(f"{len(out)} piante, scala {model.logit_scale.exp().item():.2f}")
