import type { Laberinto, Quien } from '../juego/laberinto';

// Algoritmos de búsqueda sobre el grafo del laberinto (aristas de costo 1).

export interface ResultadoBusqueda {
  /** Celdas desde el origen hasta el destino, ambos incluidos; vacío si no hay camino. */
  camino: number[];
  /** Celdas expandidas, en el orden en que se exploraron (para el modo de depuración). */
  explorados: number[];
}

/** Montículo binario de mínimos con prioridad numérica. */
class Monticulo {
  private datos: { valor: number; prioridad: number; orden: number }[] = [];
  private contador = 0;

  get tamano(): number {
    return this.datos.length;
  }

  agregar(valor: number, prioridad: number): void {
    // "orden" desempata a favor del más antiguo, para que el resultado sea determinista.
    this.datos.push({ valor, prioridad, orden: this.contador++ });
    let i = this.datos.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.menor(i, p)) break;
      [this.datos[i], this.datos[p]] = [this.datos[p], this.datos[i]];
      i = p;
    }
  }

  sacar(): number {
    const raiz = this.datos[0].valor;
    const ultimo = this.datos.pop()!;
    if (this.datos.length) {
      this.datos[0] = ultimo;
      let i = 0;
      for (;;) {
        const a = 2 * i + 1;
        const b = a + 1;
        let m = i;
        if (a < this.datos.length && this.menor(a, m)) m = a;
        if (b < this.datos.length && this.menor(b, m)) m = b;
        if (m === i) break;
        [this.datos[i], this.datos[m]] = [this.datos[m], this.datos[i]];
        i = m;
      }
    }
    return raiz;
  }

  private menor(i: number, j: number): boolean {
    const a = this.datos[i];
    const b = this.datos[j];
    return a.prioridad < b.prioridad || (a.prioridad === b.prioridad && a.orden < b.orden);
  }
}

function reconstruir(previo: Int32Array, origen: number, destino: number): number[] {
  if (origen === destino) return [origen];
  if (previo[destino] < 0) return [];
  const camino = [destino];
  for (let c = destino; c !== origen; ) {
    c = previo[c];
    camino.push(c);
  }
  return camino.reverse();
}

/** Distancia en pasos desde el origen a todas las celdas (-1 si no se llega). */
export function bfs(lab: Laberinto, origen: number, quien: Quien): Int32Array {
  const dist = new Int32Array(lab.celdas).fill(-1);
  dist[origen] = 0;
  const cola = [origen];
  for (let k = 0; k < cola.length; k++) {
    const c = cola[k];
    for (const v of lab.vecinos(c, quien)) {
      if (dist[v] < 0) {
        dist[v] = dist[c] + 1;
        cola.push(v);
      }
    }
  }
  return dist;
}

/**
 * Búsqueda informada. Con heuristica = false es Dijkstra (costo uniforme), el
 * algoritmo que usaba la versión de 2016; con la distancia Manhattan, que es
 * admisible en una cuadrícula, A* encuentra el mismo camino óptimo explorando
 * menos celdas.
 */
export function buscar(lab: Laberinto, origen: number, destino: number, quien: Quien, heuristica = true): ResultadoBusqueda {
  const g = new Int32Array(lab.celdas).fill(-1);
  const previo = new Int32Array(lab.celdas).fill(-1);
  const cerrado = new Uint8Array(lab.celdas);
  const explorados: number[] = [];
  const h = (c: number) => (heuristica ? lab.distanciaManhattan(c, destino) : 0);

  const abiertos = new Monticulo();
  g[origen] = 0;
  abiertos.agregar(origen, h(origen));

  while (abiertos.tamano) {
    const c = abiertos.sacar();
    if (cerrado[c]) continue;
    cerrado[c] = 1;
    explorados.push(c);
    if (c === destino) break;
    for (const v of lab.vecinos(c, quien)) {
      const costo = g[c] + 1;
      if (!cerrado[v] && (g[v] < 0 || costo < g[v])) {
        g[v] = costo;
        previo[v] = c;
        abiertos.agregar(v, costo + h(v));
      }
    }
  }
  return { camino: reconstruir(previo, origen, destino), explorados };
}

export const aEstrella = (lab: Laberinto, o: number, d: number, quien: Quien) => buscar(lab, o, d, quien, true);
export const dijkstra = (lab: Laberinto, o: number, d: number, quien: Quien) => buscar(lab, o, d, quien, false);

/**
 * Tabla de distancias entre todas las celdas (BFS desde cada una). Para
 * laberintos de ~300 celdas son ~90 000 números: se calcula una vez por nivel
 * y luego la evaluación de minimax consulta distancias en O(1).
 */
export class TablaDistancias {
  private readonly filas = new Map<number, Int32Array>();

  constructor(private readonly lab: Laberinto, private readonly quien: Quien) {}

  distancia(a: number, b: number): number {
    let fila = this.filas.get(a);
    if (!fila) {
      fila = bfs(this.lab, a, this.quien);
      this.filas.set(a, fila);
    }
    return fila[b];
  }
}
