# piantaLa

Fotografi una pianta, l'app la riconosce e ti dice quando annaffiarla.

## Avvio

Serve [Node.js](https://nodejs.org) 22.12 o successivo.

```bash
npm install
npm run dev
```

La prima volta scarica il modello di riconoscimento (circa 90 MB).

- Sul computer: apri `http://localhost:5173`.
- Sul telefono (stessa rete Wi-Fi): apri l'indirizzo `Network:` stampato nel terminale.

## Come funziona

- **Riconoscimento:** l'encoder di immagini di [BioCLIP](https://huggingface.co/imageomics/bioclip) (MIT), nella
  [conversione ONNX int8](https://huggingface.co/TomHarteveld/bioclip-vision-onnx), gira nel browser.
  La foto viene confrontata con un vettore per ogni pianta di `src/plants.json`. Nessuna chiave, nessuna foto inviata.
- **Annaffiatura:** un intervallo per stagione (vaso, all'aperto) più il giorno dell'ultima annaffiatura.
  Sono valori indicativi scritti a mano, **non validati da un agronomo**: non tengono conto di meteo,
  esposizione o dimensione del vaso.

## Quanto è affidabile

Misurato su 30-60 foto per pianta da [PlantNet-300K](https://huggingface.co/datasets/mikehemberger/plantnet300K)
e [47-plant-species](https://huggingface.co/datasets/34data/47-plant-species):

| Pianta | Prima risposta giusta | Tra le prime tre |
| --- | --- | --- |
| Aloe, albero di giada, pothos | 96% | 100% |
| Calendula | 95% | 97% |
| Fragola | 93% | 98% |
| Edera, falso gelsomino | 90% | 98% |
| Spatifillo | 88% | 100% |
| Lavanda | 83% | 100% |
| Geranio | 78% | 97% |
| Sansevieria | 76% | 98% |
| Sedum | 58% | 88% |

Limiti noti:

- Le altre piante dell'elenco (tra cui **basilico, rosmarino e le altre aromatiche**) non sono state misurate.
- Una pianta fuori elenco può essere scambiata per una in elenco (provato con la Monstera).
- La soglia `SOGLIA = 0.25` scarta circa l'82% delle foto senza piante e il 4% di quelle con piante.
  Su queste stesse foto è stata anche scelta, quindi nell'uso reale può andare un po' peggio.

## Aggiungere una pianta

Aggiungila a `src/plants.json`, poi rigenera i vettori:

```bash
pip install torch open_clip_torch
python tools/build_embeddings.py
```

## Comandi

- `npm test`: test della logica
- `npm run build`: versione da pubblicare in `dist/`

## Pubblicazione su GitHub Pages

A ogni push su `main`, `.github/workflows/pages.yml` esegue i test, compila e pubblica l'app.
Va attivato una volta in **Settings → Pages → Source: GitHub Actions**.
Il sito pubblicato è visibile a chiunque; da un repository privato serve un piano GitHub a pagamento.
