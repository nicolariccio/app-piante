import './style.css';
import plants from './plants.json';
import { SOGLIA } from './ranking';
import { ErroreAnalisi, riconosci } from './recognizer';
import { quandoAnnaffiare } from './watering';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const anteprima = $<HTMLImageElement>('anteprima');
const stato = $('stato');
const risultato = $('risultato');
const candidati = $('candidati');
const elenco = $<HTMLSelectElement>('elenco');
const scheda = $('scheda');
const ultima = $('ultima');
const schermata = document.querySelector('main')!;
const dettagli = $('dettagli');
const alternative = $<HTMLDetailsElement>('alternative');

let scelta: string | null = null;
let giorniFa: number | null = null;
let richiesta = 0;
let ultimoFile: File | null = null; // serve solo a "Riprova"

type Stato = 'iniziale' | 'attesa' | 'risultato' | 'sconosciuta' | 'errore';

/** Aspetto della schermata: il CSS decide cosa mostrare in base a data-stato. */
function mostraStato(nuovo: Stato) {
  schermata.dataset.stato = nuovo;
  for (const id of ['scatta', 'galleria']) $<HTMLInputElement>(id).disabled = nuovo === 'attesa';
}

/** Senza una pianta riconosciuta, l'elenco è l'unica strada: resta aperto. */
function mostraAlternative(soloElenco: boolean) {
  alternative.open = soloElenco;
  alternative.classList.toggle('solo-elenco', soloElenco);
  $('etichetta-elenco').textContent = soloElenco ? 'Cerca la pianta nell’elenco' : 'Oppure cercala nell’elenco';
}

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
  scheda.hidden = dettagli.hidden = !pianta;
  if (!pianta) return;
  const c = quandoAnnaffiare(pianta, giorniFa);
  const giorni = (n: number) => (n === 1 ? '1 giorno' : `${n} giorni`);
  const risposto = ultima.querySelector('input:checked') !== null;
  let quando: string;
  let data = '';
  if (!risposto) {
    quando = 'Manca un dettaglio';
    data = 'Dimmi qui sotto l’ultima annaffiatura.';
  } else if (c.traGiorni === null) {
    quando = 'Tocca il terriccio';
    data = 'Se è asciutto 2 cm sotto, annaffia oggi.';
  } else if (c.traGiorni === 0) {
    quando = 'Annaffia oggi';
  } else {
    quando = `Annaffia tra ${giorni(c.traGiorni)}`;
    data = c.data!.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  $('nome').textContent = pianta.nome;
  $('scientifico').textContent = pianta.scientifico;
  $('quando').textContent = quando;
  $('data').textContent = data;
  $('ritmo').textContent =
    `In ${c.stagione}, in vaso all’aperto: ` +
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
  ultima.append(label);
}

async function analizza(file: File) {
  const mia = ++richiesta;
  ultimoFile = file;
  mostraStato('attesa');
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
    mostraAlternative(!riconosciuta);
    mostraStato(riconosciuta ? 'risultato' : 'sconosciuta');
    mostraScheda();
    risultato.hidden = false;
    if (riconosciuta) $('quando').focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  } catch (errore) {
    console.error(errore);
    if (mia !== richiesta) return;
    const messaggi = {
      foto: 'Non riesco a leggere questa foto. Provane un’altra, o scattala dall’app.',
      modello: 'Non riesco ad avviare il riconoscimento. Controlla la connessione, ricarica la pagina e riprova.',
      analisi: 'L’analisi si è interrotta. Chiudi le altre app, ricarica la pagina e riprova.',
    };
    const fase = errore instanceof ErroreAnalisi ? errore.fase : 'analisi';
    const dettaglio = document.createElement('small');
    dettaglio.textContent = `Dettaglio: ${fase} – ${errore instanceof Error ? errore.message : String(errore)}`.slice(0, 220);
    stato.replaceChildren(messaggi[fase], dettaglio);
    mostraStato('errore');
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

$('riprova').addEventListener('click', () => {
  if (ultimoFile) void analizza(ultimoFile);
});
$('manuale').addEventListener('click', () => {
  // Scarta i risultati di un'eventuale foto precedente.
  scelta = null;
  elenco.value = '';
  candidati.hidden = true;
  mostraScheda();
  mostraAlternative(true);
  risultato.hidden = false;
  elenco.focus();
});
