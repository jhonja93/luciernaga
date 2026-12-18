import type { Fase, Modo } from './juego/estado';
import type { Detalle, Personalidad } from './ia/sombras';

// Todos los textos que ve el jugador, en español e inglés.

export type Idioma = 'es' | 'en';
export const IDIOMAS: Idioma[] = ['es', 'en'];

interface Textos {
  lema: string;
  opcionEstratega: string;
  minimax: string;
  expectimax: string;
  jugar: string;
  /** HTML fijo (solo etiquetas <kbd> y <br>). */
  controles: string;
  panelTitulo: string;
  panelNota: string;
  botonPausa: string;
  botonIA: string;
  botonSonido: string;
  idioma: string;
  puntos: (n: number) => string;
  record: (n: number) => string;
  nivel: (n: number, nombre: string) => string;
  niveles: Record<string, string>;
  mensajes: Partial<Record<Fase, [string, string]>>;
  modos: Record<Modo, string>;
  sombras: Record<Personalidad, { nombre: string; algoritmo: string; descripcion: string }>;
  detalle: (d: Detalle) => string;
}

const es: Textos = {
  lema: 'Ilumina el jardín nocturno juntando todas las luces. Cuatro sombras te cazan, y cada una piensa distinto.',
  opcionEstratega: 'Cómo piensa la Estratega',
  minimax: 'Minimax con poda alfa-beta (te supone perfecto)',
  expectimax: 'Expectimax (te supone impredecible)',
  jugar: 'Jugar',
  controles: '<kbd>←↑↓→</kbd> o <kbd>WASD</kbd> moverse · desliza en pantallas táctiles<br>'
    + '<kbd>P</kbd> pausa · <kbd>I</kbd> ver lo que piensa la IA · <kbd>M</kbd> sonido',
  panelTitulo: 'Lo que piensa la IA',
  panelNota: 'Líneas: camino planeado. Celdas tenues: exploradas por A*.',
  botonPausa: 'Pausa (P)',
  botonIA: 'Ver la IA (I)',
  botonSonido: 'Sonido (M)',
  idioma: 'Idioma',
  puntos: (n) => `Puntos ${n}`,
  record: (n) => `Récord ${n}`,
  nivel: (n, nombre) => `Nivel ${n} · ${nombre}`,
  niveles: { Jardín: 'Jardín', Pantano: 'Pantano', Bosque: 'Bosque' },
  mensajes: {
    listo: ['¡Prepárate!', ''],
    pausa: ['Pausa', 'P para continuar'],
    nivelCompleto: ['¡Jardín iluminado!', 'Siguiente nivel…'],
    fin: ['Se apagó la noche', 'Enter para jugar otra vez'],
  },
  modos: { guarida: 'en la guarida', saliendo: 'saliendo', caza: 'cazando', huida: 'huyendo', regreso: 'volviendo' },
  sombras: {
    rastreadora: { nombre: 'Rastreadora', algoritmo: 'A*', descripcion: 'Va directo a la luciérnaga por el camino más corto.' },
    emboscadora: { nombre: 'Emboscadora', algoritmo: 'A* a un punto adelantado', descripcion: 'Apunta a 4 casillas por delante de la luciérnaga para cerrarle el paso.' },
    errante: { nombre: 'Errante', algoritmo: 'Patrulla + A*', descripcion: 'Recorre el jardín al azar y solo persigue cuando la luciérnaga está cerca.' },
    estratega: { nombre: 'Estratega', algoritmo: 'Minimax α-β / expectimax', descripcion: 'Anticipa las respuestas de la luciérnaga varias jugadas hacia adelante.' },
  },
  detalle: (d) => {
    const base = {
      jugador: 'Objetivo: la luciérnaga',
      adelante: 'Objetivo: 4 casillas adelante',
      vista: `La vio (a ${d.distancia}); persigue`,
      patrulla: 'Patrullando',
      saliendo: 'Saliendo de la guarida',
      volviendo: 'Volviendo a la guarida',
      huida: 'Huyendo de la bengala',
      decision: `${d.algoritmo === 'expectimax' ? 'Expectimax' : 'Minimax α-β'} (prof. ${d.profundidad}): ${d.nodos} nodos, valor ${d.valor?.toFixed(1)}`,
    }[d.motivo];
    return d.explorados === undefined ? base : `${base} · A*: ${d.explorados} celdas exploradas`;
  },
};

const en: Textos = {
  lema: 'Light up the night garden by collecting every light. Four shadows hunt you, and each one thinks differently.',
  opcionEstratega: 'How the Strategist thinks',
  minimax: 'Minimax with alpha-beta pruning (assumes you play perfectly)',
  expectimax: 'Expectimax (assumes you are unpredictable)',
  jugar: 'Play',
  controles: '<kbd>←↑↓→</kbd> or <kbd>WASD</kbd> move · swipe on touch screens<br>'
    + '<kbd>P</kbd> pause · <kbd>I</kbd> see what the AI thinks · <kbd>M</kbd> sound',
  panelTitulo: 'What the AI is thinking',
  panelNota: 'Lines: planned path. Faint cells: explored by A*.',
  botonPausa: 'Pause (P)',
  botonIA: 'Show the AI (I)',
  botonSonido: 'Sound (M)',
  idioma: 'Language',
  puntos: (n) => `Score ${n}`,
  record: (n) => `Best ${n}`,
  nivel: (n, nombre) => `Level ${n} · ${nombre}`,
  niveles: { Jardín: 'Garden', Pantano: 'Swamp', Bosque: 'Forest' },
  mensajes: {
    listo: ['Get ready!', ''],
    pausa: ['Paused', 'P to continue'],
    nivelCompleto: ['Garden lit up!', 'Next level…'],
    fin: ['The night went dark', 'Enter to play again'],
  },
  modos: { guarida: 'in the den', saliendo: 'leaving', caza: 'hunting', huida: 'fleeing', regreso: 'returning' },
  sombras: {
    rastreadora: { nombre: 'Tracker', algoritmo: 'A*', descripcion: 'Heads straight for the firefly along the shortest path.' },
    emboscadora: { nombre: 'Ambusher', algoritmo: 'A* to a point ahead', descripcion: 'Aims 4 tiles ahead of the firefly to cut it off.' },
    errante: { nombre: 'Wanderer', algoritmo: 'Patrol + A*', descripcion: 'Roams the garden at random and only chases when the firefly is close.' },
    estratega: { nombre: 'Strategist', algoritmo: 'Minimax α-β / expectimax', descripcion: 'Anticipates the firefly’s replies several moves ahead.' },
  },
  detalle: (d) => {
    const base = {
      jugador: 'Target: the firefly',
      adelante: 'Target: 4 tiles ahead',
      vista: `Spotted it (${d.distancia} away); chasing`,
      patrulla: 'Patrolling',
      saliendo: 'Leaving the den',
      volviendo: 'Returning to the den',
      huida: 'Fleeing the flare',
      decision: `${d.algoritmo === 'expectimax' ? 'Expectimax' : 'Minimax α-β'} (depth ${d.profundidad}): ${d.nodos} nodes, value ${d.valor?.toFixed(1)}`,
    }[d.motivo];
    return d.explorados === undefined ? base : `${base} · A*: ${d.explorados} cells explored`;
  },
};

const TEXTOS: Record<Idioma, Textos> = { es, en };

let actual: Idioma = 'es';

/** Textos en el idioma actual. */
export function t(): Textos {
  return TEXTOS[actual];
}

export function idioma(): Idioma {
  return actual;
}

export function cambiarIdioma(nuevo: Idioma): void {
  actual = nuevo;
  document.documentElement.lang = nuevo;
}

/** Idioma inicial: el guardado o, si no hay, el del navegador. */
export function idiomaInicial(guardado: string | null): Idioma {
  if (guardado === 'es' || guardado === 'en') return guardado;
  return (navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en';
}
