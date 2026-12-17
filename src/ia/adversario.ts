import type { Laberinto } from '../juego/laberinto';
import type { TablaDistancias } from './busqueda';

// Búsqueda adversaria entre una sombra (cazadora, MAX) y la luciérnaga (presa, MIN).
//
// Cada "ply" mueve a uno solo: primero la sombra, luego la luciérnaga. La
// evaluación premia estar cerca y dejar a la presa con pocas salidas que la
// alejen; atraparla vale mucho, y más cuanto antes ocurra.

export type Algoritmo = 'minimax' | 'expectimax';

export interface Situacion {
  cazador: number;
  presa: number;
}

export interface Decision {
  /** Celda vecina a la que conviene moverse (la misma si no hay jugada). */
  mejor: number;
  valor: number;
  /** Nodos del árbol visitados (para comparar la poda alfa-beta). */
  nodos: number;
}

const ATRAPADA = 1000;

export class Adversario {
  constructor(
    private readonly lab: Laberinto,
    private readonly dist: TablaDistancias,
  ) {}

  /** Valor de una situación para el cazador (más alto es mejor). */
  evaluar(s: Situacion): number {
    const d = this.dist.distancia(s.cazador, s.presa);
    if (d === 0) return ATRAPADA;
    if (d < 0) return -ATRAPADA;   // no se alcanzan
    let escapes = 0;
    for (const v of this.lab.vecinos(s.presa, 'jugador')) {
      if (this.dist.distancia(s.cazador, v) > d) escapes += 1;
    }
    return -d - 0.5 * escapes;
  }

  /**
   * Minimax con poda alfa-beta. Con poda = false explora el árbol completo.
   * Los movimientos se ordenan para probar primero los más prometedores
   * (acercarse / alejarse), lo que hace que la poda corte mucho antes.
   */
  minimax(s: Situacion, profundidad: number, poda = true): Decision {
    let nodos = 0;
    const lab = this.lab;
    const d = (a: number, b: number) => this.dist.distancia(a, b);

    const valor = (s: Situacion, p: number, turnoCazador: boolean, alfa: number, beta: number): number => {
      nodos += 1;
      if (s.cazador === s.presa) return ATRAPADA + p;   // atrapar antes vale más
      if (p === 0) return this.evaluar(s);

      if (turnoCazador) {
        let mejor = -Infinity;
        const jugadas = [...lab.vecinos(s.cazador, 'jugador')].sort((a, b) => d(a, s.presa) - d(b, s.presa));
        for (const c of jugadas) {
          mejor = Math.max(mejor, valor({ cazador: c, presa: s.presa }, p - 1, false, alfa, beta));
          alfa = Math.max(alfa, mejor);
          if (poda && alfa >= beta) break;
        }
        return mejor === -Infinity ? this.evaluar(s) : mejor;
      }
      let peor = Infinity;
      const jugadas = [...lab.vecinos(s.presa, 'jugador')].sort((a, b) => d(s.cazador, b) - d(s.cazador, a));
      for (const c of jugadas) {
        peor = Math.min(peor, valor({ cazador: s.cazador, presa: c }, p - 1, true, alfa, beta));
        beta = Math.min(beta, peor);
        if (poda && alfa >= beta) break;
      }
      return peor === Infinity ? this.evaluar(s) : peor;
    };

    // En la raíz, la cota alfa del mejor hermano ya visto también poda a los siguientes.
    return this.raiz(s, profundidad, (hijo, alfa) => valor(hijo, profundidad - 1, false, poda ? alfa : -Infinity, Infinity), () => nodos);
  }

  /**
   * Expectimax: la presa no es un adversario perfecto, sino que elige al azar
   * entre sus movimientos (nodo de azar = promedio). Es más agresivo que
   * minimax cuando el jugador no juega de forma óptima.
   */
  expectimax(s: Situacion, profundidad: number): Decision {
    let nodos = 0;
    const lab = this.lab;

    const valor = (s: Situacion, p: number, turnoCazador: boolean): number => {
      nodos += 1;
      if (s.cazador === s.presa) return ATRAPADA + p;
      if (p === 0) return this.evaluar(s);
      if (turnoCazador) {
        const hijos = lab.vecinos(s.cazador, 'jugador');
        if (!hijos.length) return this.evaluar(s);
        return Math.max(...hijos.map((c) => valor({ cazador: c, presa: s.presa }, p - 1, false)));
      }
      const hijos = lab.vecinos(s.presa, 'jugador');
      if (!hijos.length) return this.evaluar(s);
      return hijos.reduce((suma, c) => suma + valor({ cazador: s.cazador, presa: c }, p - 1, true), 0) / hijos.length;
    };

    return this.raiz(s, profundidad, (hijo) => valor(hijo, profundidad - 1, false), () => nodos);
  }

  decidir(algoritmo: Algoritmo, s: Situacion, profundidad: number): Decision {
    return algoritmo === 'minimax' ? this.minimax(s, profundidad) : this.expectimax(s, profundidad);
  }

  /** Nivel raíz: prueba cada movimiento del cazador y se queda con el mejor. */
  private raiz(s: Situacion, profundidad: number, valorDe: (hijo: Situacion, alfa: number) => number, nodos: () => number): Decision {
    let mejor = s.cazador;
    let mejorValor = -Infinity;
    const jugadas = [...this.lab.vecinos(s.cazador, 'jugador')]
      .sort((a, b) => this.dist.distancia(a, s.presa) - this.dist.distancia(b, s.presa));
    for (const c of jugadas) {
      const v = c === s.presa ? ATRAPADA + profundidad : valorDe({ cazador: c, presa: s.presa }, mejorValor);
      if (v > mejorValor) {
        mejorValor = v;
        mejor = c;
      }
    }
    return { mejor, valor: mejorValor === -Infinity ? this.evaluar(s) : mejorValor, nodos: nodos() + 1 };
  }
}
