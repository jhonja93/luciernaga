import type { Dir, Laberinto } from '../juego/laberinto';
import { aEstrella, TablaDistancias } from './busqueda';
import { Adversario, type Algoritmo } from './adversario';

// "Cerebros" de las sombras. Cada personalidad decide, al llegar al centro de
// una celda, a qué celda vecina ir. Además devuelve lo que pensó (camino y
// celdas exploradas) para dibujarlo en el modo de depuración.

export type Personalidad = 'rastreadora' | 'emboscadora' | 'errante' | 'estratega';

export const PERFILES: Record<Personalidad, { nombre: string; color: string; algoritmo: string; descripcion: string }> = {
  rastreadora: { nombre: 'Rastreadora', color: '#ff5d73', algoritmo: 'A*', descripcion: 'Va directo a la luciérnaga por el camino más corto.' },
  emboscadora: { nombre: 'Emboscadora', color: '#b48cff', algoritmo: 'A* a un punto adelantado', descripcion: 'Apunta a 4 casillas por delante de la luciérnaga para cerrarle el paso.' },
  errante: { nombre: 'Errante', color: '#4fd1c5', algoritmo: 'Patrulla + A*', descripcion: 'Recorre el jardín al azar y solo persigue cuando la luciérnaga está cerca.' },
  estratega: { nombre: 'Estratega', color: '#ffa24c', algoritmo: 'Minimax α-β / expectimax', descripcion: 'Anticipa las respuestas de la luciérnaga varias jugadas hacia adelante.' },
};

export interface Pensamiento {
  /** Celda vecina elegida (o la actual si no hay salida). */
  siguiente: number;
  /** Camino previsto, desde la celda actual. */
  camino: number[];
  explorados: number[];
  /** Detalle para el panel de depuración. */
  detalle: string;
}

export interface Entorno {
  jugador: number;
  dirJugador: Dir | null;
  algoritmo: Algoritmo;
  profundidad: number;
  azar: () => number;
}

export class Cerebros {
  readonly distancias: TablaDistancias;
  private readonly adversario: Adversario;
  private readonly patrullas = new Map<number, number>();   // sombra → celda objetivo

  constructor(private readonly lab: Laberinto) {
    this.distancias = new TablaDistancias(lab, 'jugador');
    this.adversario = new Adversario(lab, this.distancias);
  }

  /** Decide el siguiente paso de una sombra en modo caza. */
  cazar(id: number, personalidad: Personalidad, desde: number, previa: number, e: Entorno): Pensamiento {
    switch (personalidad) {
      case 'rastreadora':
        return this.irA(desde, e.jugador, previa, 'Objetivo: la luciérnaga');
      case 'emboscadora': {
        const objetivo = this.adelantada(e.jugador, e.dirJugador, 4);
        return this.irA(desde, objetivo, previa, 'Objetivo: 4 casillas adelante');
      }
      case 'errante': {
        const d = this.distancias.distancia(desde, e.jugador);
        if (d >= 0 && d <= 6) return this.irA(desde, e.jugador, previa, `La vio (a ${d}); persigue`);
        let objetivo = this.patrullas.get(id);
        if (objetivo === undefined || objetivo === desde) {
          objetivo = this.celdaAlAzar(e.azar);
          this.patrullas.set(id, objetivo);
        }
        return this.irA(desde, objetivo, previa, 'Patrullando');
      }
      case 'estratega': {
        // Minimax solo funciona fuera de la guarida (usa el grafo del jugador).
        if (this.lab.enGuarida(desde)) return this.irA(desde, e.jugador, previa, 'Saliendo');
        const r = this.adversario.decidir(e.algoritmo, { cazador: desde, presa: e.jugador }, e.profundidad);
        const plan = aEstrella(this.lab, r.mejor, e.jugador, 'jugador');
        const nombre = e.algoritmo === 'minimax' ? 'Minimax α-β' : 'Expectimax';
        return {
          siguiente: r.mejor,
          camino: [desde, ...plan.camino],
          explorados: [],
          detalle: `${nombre} (prof. ${e.profundidad}): ${r.nodos} nodos, valor ${r.valor.toFixed(1)}`,
        };
      }
    }
  }

  /** Huir de la luciérnaga cuando está encendida una bengala. */
  huir(desde: number, previa: number, jugador: number, azar: () => number): Pensamiento {
    const opciones = this.lab.vecinos(desde, 'sombra').filter((v) => !this.lab.enGuarida(v) || this.lab.enGuarida(desde));
    const candidatas = opciones.length > 1 ? opciones.filter((v) => v !== previa) : opciones;
    let mejor = desde;
    let mejorValor = -Infinity;
    for (const v of candidatas) {
      const valor = this.distancias.distancia(v, jugador) + azar() * 0.9;   // un poco de azar para no ser predecible
      if (valor > mejorValor) {
        mejorValor = valor;
        mejor = v;
      }
    }
    return { siguiente: mejor, camino: [desde, mejor], explorados: [], detalle: 'Huyendo de la bengala' };
  }

  /** Volver a la guarida (después de ser atrapada) o salir de ella. */
  irA(desde: number, destino: number, previa: number, detalle: string): Pensamiento {
    const r = aEstrella(this.lab, desde, destino, 'sombra');
    let siguiente = r.camino[1] ?? desde;
    // No dar media vuelta si hay otra salida igual de buena (evita titubeos).
    if (siguiente === previa && r.camino.length > 2) {
      const alternativa = this.lab.vecinos(desde, 'sombra')
        .filter((v) => v !== previa)
        .find((v) => this.distancias.distancia(v, destino) >= 0 && this.distancias.distancia(v, destino) < r.camino.length - 1);
      if (alternativa !== undefined) siguiente = alternativa;
    }
    return { siguiente, camino: r.camino, explorados: r.explorados, detalle: `${detalle} · A*: ${r.explorados.length} celdas exploradas` };
  }

  /** Celda transitable más lejana (hasta n pasos) en la dirección de la luciérnaga. */
  private adelantada(desde: number, dir: Dir | null, n: number): number {
    if (!dir) return desde;
    let c = desde;
    for (let k = 0; k < n; k++) {
      const s = this.lab.paso(c, dir, 'jugador');
      if (s < 0) break;
      c = s;
    }
    return c;
  }

  private celdaAlAzar(azar: () => number): number {
    for (;;) {
      const i = Math.floor(azar() * this.lab.celdas);
      if (this.lab.transitable(i, 'jugador') && !this.lab.enGuarida(i)) return i;
    }
  }
}
