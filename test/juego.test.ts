import { describe, expect, test } from 'vitest';
import { Juego } from '../src/juego/estado';

/** Avanza la simulación en pasos de 1/60 s. */
function correr(j: Juego, segundos: number, hasta?: () => boolean): void {
  for (let t = 0; t < segundos; t += 1 / 60) {
    j.actualizar(1 / 60);
    if (hasta?.()) return;
  }
}

function nuevo(): Juego {
  const j = new Juego({ semilla: 42 });
  j.iniciar();
  correr(j, 2);   // termina la fase "listo"
  return j;
}

describe('reglas del juego', () => {
  test('empieza en "listo" y luego se juega', () => {
    const j = new Juego({ semilla: 1 });
    expect(j.fase).toBe('menu');
    j.iniciar();
    expect(j.fase).toBe('listo');
    expect(j.eventos).toContain('inicio');
    correr(j, 2);
    expect(j.fase).toBe('jugando');
  });

  test('al moverse come luces y suma puntos', () => {
    const j = nuevo();
    const luces = j.lab.luces.size;
    j.dirigir('izquierda');
    correr(j, 0.6);
    expect(j.lab.luces.size).toBeLessThan(luces);
    expect(j.puntos).toBe((luces - j.lab.luces.size) * 10);
    expect(j.eventos).toContain('luz');
  });

  test('no atraviesa muros', () => {
    const j = nuevo();
    j.dirigir('arriba');   // en el Jardín hay un muro sobre el inicio
    correr(j, 0.5);
    expect(j.jugador.celda).toBe(j.lab.inicio);
  });

  test('las sombras salen de la guarida y persiguen', () => {
    const j = nuevo();
    correr(j, 1.5);
    const primera = j.sombras[0];
    expect(['caza', 'saliendo']).toContain(primera.modo);
    expect(j.lab.enGuarida(primera.celda) && primera.modo === 'caza').toBe(false);
    expect(j.sombras[3].modo).toBe('guarida');   // la cuarta sale más tarde
  });

  test('si una sombra la alcanza, pierde una vida', () => {
    const j = nuevo();
    correr(j, 30, () => j.fase === 'muriendo');   // quieta, la alcanzan
    expect(j.fase).toBe('muriendo');
    correr(j, 2);
    expect(j.vidas).toBe(2);
    expect(j.fase).toBe('listo');
    expect(j.jugador.celda).toBe(j.lab.inicio);
  });

  test('la bengala hace huir a las sombras y se pueden atrapar', () => {
    const j = nuevo();
    correr(j, 3);
    const cazando = j.sombras.find((s) => s.modo === 'caza')!;
    // Pone a la luciérnaga sobre una bengala y a una sombra justo al lado.
    const bengala = [...j.lab.bengalas][0];
    j.jugador.celda = j.jugador.destino = bengala;
    j.jugador.avance = 0;
    j.jugador.deseada = j.jugador.dir = null;
    j.actualizar(1 / 60);
    // (la luciérnaga está quieta: come al intentar moverse)
    j.dirigir(j.lab.direccion(bengala, j.lab.vecinos(bengala, 'jugador')[0])!);
    j.actualizar(1 / 60);
    expect(j.bengala).toBeGreaterThan(0);
    expect(j.eventos).toContain('bengala');
    expect(cazando.modo).toBe('huida');

    const antes = j.puntos;
    cazando.celda = cazando.destino = j.jugador.celda;
    cazando.avance = j.jugador.avance;
    j.actualizar(1 / 60);
    expect(cazando.modo).toBe('regreso');
    expect(j.puntos - antes).toBeGreaterThanOrEqual(200);

    correr(j, j.duracionBengala() + 0.5);
    expect(j.sombras.some((s) => s.modo === 'huida')).toBe(false);
  });

  test('al comer todo pasa al siguiente nivel', () => {
    const j = nuevo();
    j.lab.luces.clear();
    j.lab.bengalas.clear();
    j.lab.luces.add(j.lab.paso(j.lab.inicio, 'izquierda', 'jugador'));
    j.dirigir('izquierda');
    correr(j, 0.5);
    expect(j.fase).toBe('nivelCompleto');
    correr(j, 2.2);
    expect(j.nivel).toBe(1);
    expect(j.lab.nombre).toBe('Pantano');
    expect(j.fase).toBe('listo');
  });

  test('sin vidas, termina la partida y guarda el récord', () => {
    const j = new Juego({ semilla: 3, record: 5 });
    j.iniciar();
    j.vidas = 1;
    correr(j, 2);
    j.dirigir('izquierda');
    correr(j, 60, () => j.fase === 'fin');
    expect(j.fase).toBe('fin');
    expect(j.record).toBeGreaterThanOrEqual(Math.max(5, j.puntos));
  });
});
