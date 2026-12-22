import './style.css';
import plants from './plants.json';
import { SOGLIA } from './ranking';
import { riconosci } from './recognizer';
import { quandoAnnaffiare } from './watering';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const anteprima = $<HTMLImageElement>('anteprima');
const stato = $('stato');
const risultato = $('risultato');
const candidati = $('candidati');
const elenco = $<HTMLSelectElement>('elenco');
const scheda = $('scheda');
const ultima = $('ultima');

let scelta: string | null = null;
let giorniFa: number | null = null;
let richiesta = 0;

function radio(nome: string, testo: string, sotto: string, onScelta: () => void): HTMLLabelElement {
  const label = document.createElement('label');
  label.className = 'opzione';
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = nome;
  input.addEventListener('change', onScelta);
  const span = document.createElement('span');
  span.textContent = testo;
  if (sotto) {
    const small = document.createElement('small');
    small.textContent = sotto;
    span.append(small);
  }
  label.append(input, span);
  return label;
}

function mostraScheda() {
  const pianta = plants.find((p) => p.id === scelta);
  scheda.hidden = !pianta;
  if (!pianta) return;
  const c = quandoAnnaffiare(pianta, giorniFa);
  const giorni = (n: number) => (n === 1 ? '1 giorno' : `${n} giorni`);
  let quando: string;
  if (c.traGiorni === null) {
    quando = 'Tocca il terriccio: se è asciutto 2 cm sotto, annaffia oggi.';
  } else if (c.traGiorni === 0) {
    quando = 'Annaffia oggi';
  } else {
    const data = c.data!.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    quando = `Annaffia tra ${giorni(c.traGiorni)}: ${data}`;
  }
  $('quando').textContent = quando;
  $('ritmo').textContent =
    `${pianta.nome} in ${c.stagione}: ` +
    (c.intervallo === 1 ? 'ogni giorno.' : `circa ogni ${c.intervallo} giorni.`);
  $('consiglio').textContent = pianta.consiglio;
}

for (const p of [...plants].sort((a, b) => a.nome.localeCompare(b.nome, 'it'))) {
  elenco.add(new Option(p.nome, p.id));
}
elenco.addEventListener('change', () => {
  scelta = elenco.value || null;
  candidati.querySelectorAll('input').forEach((i) => (i.checked = false));
  mostraScheda();
});

const risposte: [string, number | null][] = [
  ['Oggi', 0],
  ['Ieri', 1],
  ['3 giorni fa', 3],
  ['Una settimana fa', 7],
  ['Due settimane o più', 14],
  ['Non lo so', null],
];
for (const [testo, valore] of risposte) {
  const label = radio('ultima', testo, '', () => {
    giorniFa = valore;
    mostraScheda();
  });
  label.querySelector('input')!.checked = valore === null;
  ultima.append(label);
}

async function analizza(file: File) {
  const mia = ++richiesta;
  URL.revokeObjectURL(anteprima.src);
  anteprima.src = URL.createObjectURL(file);
  anteprima.hidden = false;
  risultato.hidden = true;
  stato.textContent = 'Sto guardando la foto… (la prima volta ci vuole di più)';
  try {
    const classifica = await riconosci(file);
    if (mia !== richiesta) return; // nel frattempo è arrivata un'altra foto

    scelta = null;
    elenco.value = '';
    candidati.querySelectorAll('.opzione').forEach((n) => n.remove());
    const riconosciuta = classifica[0].somiglianza >= SOGLIA;
    candidati.hidden = !riconosciuta;
    if (riconosciuta) {
      for (const { id } of classifica.slice(0, 3)) {
        const p = plants.find((x) => x.id === id)!;
        candidati.append(
          radio('pianta', p.nome, p.scientifico, () => {
            scelta = id;
            elenco.value = '';
            mostraScheda();
          }),
        );
      }
      candidati.querySelector('input')!.checked = true;
      scelta = classifica[0].id;
      stato.textContent = '';
    } else {
      stato.textContent =
        'Non riconosco una pianta. Riprova più da vicino e con più luce, oppure scegli dall’elenco.';
    }
    mostraScheda();
    risultato.hidden = false;
  } catch (errore) {
    console.error(errore);
    if (mia === richiesta) stato.textContent = 'Non sono riuscito ad analizzare la foto. Controlla la connessione e riprova.';
  }
}

for (const id of ['scatta', 'galleria']) {
  $<HTMLInputElement>(id).addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // permette di riscegliere la stessa foto
    if (file) void analizza(file);
  });
}
