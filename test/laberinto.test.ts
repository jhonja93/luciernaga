import { describe, expect, test } from 'vitest';
import { Laberinto } from '../src/juego/laberinto';
import { MAPAS, crearNivel } from '../src/juego/niveles';
import { bfs } from '../src/ia/busqueda';

describe('laberintos', () => {
  test.each(MAPAS.map((m, i) => [m.nombre, i] as const))('%s es válido y se puede completar', (_nombre, i) => {
    const lab = crearNivel(i);
    const desdeInicio = bfs(lab, lab.inicio, 'jugador');

    // Toda luz y bengala se alcanza desde el inicio.
    for (const c of [...lab.luces, ...lab.bengalas]) expect(desdeInicio[c], `celda (${lab.x(c)}, ${lab.y(c)})`).toBeGreaterThan(0);
    expect(lab.luces.size).toBeGreaterThan(50);
    expect(lab.bengalas.size).toBe(4);

    // La guarida está cerrada para la luciérnaga, pero las sombras salen por la puerta.
    for (const g of lab.guarida) expect(desdeInicio[g]).toBe(-1);
    const desdeGuarida = bfs(lab, lab.guarida[0], 'sombra');
    expect(desdeGuarida[lab.inicio]).toBeGreaterThan(0);
    expect(lab.enGuarida(lab.salida)).toBe(false);

    // El borde es todo muro (nadie se sale del mapa).
    for (let x = 0; x < lab.ancho; x++) {
      expect(lab.tipos[lab.indice(x, 0)]).toBe('muro');
      expect(lab.tipos[lab.indice(x, lab.alto - 1)]).toBe('muro');
    }
  });

  test('rechaza mapas mal formados', () => {
    expect(() => new Laberinto('x', ['###', '#L#', '####'])).toThrow(/fila 2/);
    expect(() => new Laberinto('x', ['#####', '#L..#', '#####'])).toThrow(/guarida/);
    expect(() => new Laberinto('x', ['#####', '#L?S#', '##-##'])).toThrow(/desconocido/);
  });

  test('vecinos y direcciones', () => {
    const lab = new Laberinto('mini', [
      '#####',
      '#L..#',
      '#.#-#',
      '#..S#',
      '#####',
    ]);
    const inicio = lab.inicio;
    expect(lab.vecinos(inicio, 'jugador').map((c) => lab.direccion(inicio, c)).sort()).toEqual(['abajo', 'derecha']);
    const antesDePuerta = lab.indice(3, 1);
    expect(lab.vecinos(antesDePuerta, 'jugador')).toHaveLength(1);   // la puerta no es para la luciérnaga
    expect(lab.vecinos(antesDePuerta, 'sombra')).toHaveLength(2);
  });
});
