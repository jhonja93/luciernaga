import type { Dir, Laberinto } from '../juego/laberinto';
import { aEstrella, TablaDistancias } from './busqueda';
import { Adversario, type Algoritmo } from './adversario';

// "Cerebros" de las sombras. Cada personalidad decide, al llegar al centro de
// una celda, a qué celda vecina ir. Además devuelve lo que pensó (camino y
// celdas exploradas) para dibujarlo en el modo de depuración.

export type Personalidad = 'rastreadora' | 'emboscadora' | 'errante' | 'estratega';

// Los nombres y descripciones de cada personalidad están en src/i18n.ts.
export const PERFILES: Record<Personalidad, { color: string }> = {
  rastreadora: { color: '#ff5d73' },
  emboscadora: { color: '#b48cff' },
  errante: { color: '#4fd1c5' },
  estratega: { color: '#ffa24c' },
};

/** Por qué una sombra va hacia donde va. La vista lo convierte en texto en el idioma elegido. */
export type Motivo = 'jugador' | 'adelante' | 'vista' | 'patrulla' | 'saliendo' | 'volviendo' | 'huida' | 'decision';

export interface Detalle {
  motivo: Motivo;
  /** Celdas que exploró A* para planear el camino. */
  explorados?: number;
  /** Distancia a la luciérnaga cuando la Errante la ve. */
  distancia?: number;
  /** Datos de la decisión de la Estratega. */
  algoritmo?: Algoritmo;
  profundidad?: number;
  nodos?: number;
  valor?: number;
}

export interface Pensamiento {
  /** Celda vecina elegida (o la actual si no hay salida). */
  siguiente: number;
  /** Camino previsto, desde la celda actual. */
  camino: number[];
  explorados: number[];
  /** Detalle para el panel de depuración. */
  detalle: Detalle;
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
        return this.irA(desde, e.jugador, previa, { motivo: 'jugador' });
      case 'emboscadora': {
        const objetivo = this.adelantada(e.jugador, e.dirJugador, 4);
        return this.irA(desde, objetivo, previa, { motivo: 'adelante' });
      }
      case 'errante': {
        const d = this.distancias.distancia(desde, e.jugador);
        if (d >= 0 && d <= 6) return this.irA(desde, e.jugador, previa, { motivo: 'vista', distancia: d });
        let objetivo = this.patrullas.get(id);
        if (objetivo === undefined || objetivo === desde) {
          objetivo = this.celdaAlAzar(e.azar);
          this.patrullas.set(id, objetivo);
        }
        return this.irA(desde, objetivo, previa, { motivo: 'patrulla' });
      }
      case 'estratega': {
        // Minimax solo funciona fuera de la guarida (usa el grafo del jugador).
        if (this.lab.enGuarida(desde)) return this.irA(desde, e.jugador, previa, { motivo: 'saliendo' });
        const r = this.adversario.decidir(e.algoritmo, { cazador: desde, presa: e.jugador }, e.profundidad);
        const plan = aEstrella(this.lab, r.mejor, e.jugador, 'jugador');
        return {
          siguiente: r.mejor,
          camino: [desde, ...plan.camino],
          explorados: [],
          detalle: { motivo: 'decision', algoritmo: e.algoritmo, profundidad: e.profundidad, nodos: r.nodos, valor: r.valor },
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
    return { siguiente: mejor, camino: [desde, mejor], explorados: [], detalle: { motivo: 'huida' } };
  }

  /** Volver a la guarida (después de ser atrapada) o salir de ella. */
  irA(desde: number, destino: number, previa: number, detalle: Detalle): Pensamiento {
    const r = aEstrella(this.lab, desde, destino, 'sombra');
    let siguiente = r.camino[1] ?? desde;
    // No dar media vuelta si hay otra salida igual de buena (evita titubeos).
    if (siguiente === previa && r.camino.length > 2) {
      const alternativa = this.lab.vecinos(desde, 'sombra')
        .filter((v) => v !== previa)
        .find((v) => this.distancias.distancia(v, destino) >= 0 && this.distancias.distancia(v, destino) < r.camino.length - 1);
      if (alternativa !== undefined) siguiente = alternativa;
    }
    return { siguiente, camino: r.camino, explorados: r.explorados, detalle: { ...detalle, explorados: r.explorados.length } };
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
