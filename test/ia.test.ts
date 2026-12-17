import { describe, expect, test } from 'vitest';
import { Laberinto } from '../src/juego/laberinto';
import { crearNivel, MAPAS } from '../src/juego/niveles';
import { aEstrella, bfs, dijkstra, TablaDistancias } from '../src/ia/busqueda';
import { Adversario } from '../src/ia/adversario';
import { crearAzar } from '../src/juego/estado';

function celdasLibres(lab: Laberinto): number[] {
  return lab.tipos.map((t, i) => (t === 'pasillo' && !lab.enGuarida(i) ? i : -1)).filter((i) => i >= 0);
}

describe('búsquedas', () => {
  test('A* y Dijkstra encuentran caminos óptimos; A* explora menos', () => {
    const azar = crearAzar(7);
    let exploradosA = 0;
    let exploradosD = 0;
    for (let n = 0; n < MAPAS.length; n++) {
      const lab = crearNivel(n);
      const libres = celdasLibres(lab);
      for (let k = 0; k < 60; k++) {
        const o = libres[Math.floor(azar() * libres.length)];
        const d = libres[Math.floor(azar() * libres.length)];
        const optimo = bfs(lab, o, 'jugador')[d];
        const a = aEstrella(lab, o, d, 'jugador');
        const dj = dijkstra(lab, o, d, 'jugador');
        expect(a.camino.length - 1).toBe(optimo);
        expect(dj.camino.length - 1).toBe(optimo);
        // El camino es continuo: cada paso va a una celda vecina.
        a.camino.slice(1).forEach((c, i) => expect(lab.vecinos(a.camino[i], 'jugador')).toContain(c));
        exploradosA += a.explorados.length;
        exploradosD += dj.explorados.length;
      }
    }
    expect(exploradosA).toBeLessThan(exploradosD * 0.8);
  });

  test('sin camino devuelve vacío', () => {
    const lab = crearNivel(0);
    expect(aEstrella(lab, lab.inicio, lab.guarida[0], 'jugador').camino).toEqual([]);
  });
});

describe('búsqueda adversaria', () => {
  const lab = crearNivel(0);
  const adv = new Adversario(lab, new TablaDistancias(lab, 'jugador'));

  test('la poda alfa-beta da el mismo valor que minimax completo, con menos nodos', () => {
    const azar = crearAzar(11);
    const libres = celdasLibres(lab);
    let conPoda = 0;
    let sinPoda = 0;
    for (let k = 0; k < 25; k++) {
      const s = { cazador: libres[Math.floor(azar() * libres.length)], presa: libres[Math.floor(azar() * libres.length)] };
      if (s.cazador === s.presa) continue;
      const a = adv.minimax(s, 5, true);
      const b = adv.minimax(s, 5, false);
      expect(a.valor).toBeCloseTo(b.valor, 9);
      conPoda += a.nodos;
      sinPoda += b.nodos;
    }
    expect(conPoda).toBeLessThan(sinPoda * 0.6);
  });

  test('si la presa está al lado, la atrapa', () => {
    const presa = lab.inicio;
    const cazador = lab.vecinos(presa, 'jugador')[0];
    for (const algoritmo of ['minimax', 'expectimax'] as const) {
      expect(adv.decidir(algoritmo, { cazador, presa }, 4).mejor).toBe(presa);
    }
  });

  test('en un pasillo, avanza hacia la presa', () => {
    const recto = new Laberinto('pasillo', [
      '#########',
      '#.......#',
      '#.##-##L#',
      '#..#S#..#',
      '#########',
    ]);
    const a = new Adversario(recto, new TablaDistancias(recto, 'jugador'));
    const cazador = recto.indice(1, 1);
    const presa = recto.indice(7, 1);
    for (const algoritmo of ['minimax', 'expectimax'] as const) {
      expect(a.decidir(algoritmo, { cazador, presa }, 6).mejor).toBe(recto.indice(2, 1));
    }
  });
});
