export interface Plant {
  id: string;
  nome: string;
  scientifico: string;
  famiglia: string;
  /** Giorni tra due annaffiature: primavera, estate, autunno, inverno (vaso, all'aperto). */
  giorni: number[];
  consiglio: string;
}
