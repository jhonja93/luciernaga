import { describe, expect, test } from 'vitest';
import { IDIOMAS, cambiarIdioma, t } from '../src/i18n';
import { MAPAS } from '../src/juego/niveles';
import type { Motivo } from '../src/ia/sombras';

const MOTIVOS: Motivo[] = ['jugador', 'adelante', 'vista', 'patrulla', 'saliendo', 'volviendo', 'huida', 'decision'];

describe.each(IDIOMAS)('textos en %s', (idioma) => {
  // cambiarIdioma toca document.documentElement; en las pruebas basta un objeto falso.
  (globalThis as { document?: unknown }).document ??= { documentElement: {} };
  cambiarIdioma(idioma);

  test('tiene nombre para cada jardín', () => {
    for (const m of MAPAS) expect(t().niveles[m.nombre]).toBeTruthy();
  });

  test('describe cada motivo sin huecos', () => {
    for (const motivo of MOTIVOS) {
      const texto = t().detalle({ motivo, explorados: 12, distancia: 3, algoritmo: 'minimax', profundidad: 6, nodos: 50, valor: -11.5 });
      expect(texto).not.toMatch(/undefined|NaN/);
      expect(texto).toContain('12');
    }
  });

  test('todos los textos están llenos', () => {
    for (const [clave, valor] of Object.entries(t())) {
      if (typeof valor === 'string') expect(valor, clave).not.toBe('');
    }
  });
});
