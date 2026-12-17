import { type Dir, type Laberinto, OPUESTA } from './laberinto';
import { crearNivel } from './niveles';
import { Cerebros, type Pensamiento, type Personalidad } from '../ia/sombras';
import type { Algoritmo } from '../ia/adversario';

// Estado y reglas de Luciérnaga. No sabe nada de la pantalla: avanza con
// actualizar(dt) y deja en "eventos" lo que pasó (para sonidos y efectos).

export type Fase = 'menu' | 'listo' | 'jugando' | 'pausa' | 'muriendo' | 'nivelCompleto' | 'fin';
export type Evento = 'inicio' | 'luz' | 'bengala' | 'atrapa' | 'muerte' | 'nivel' | 'vida' | 'fin';
export type Modo = 'guarida' | 'saliendo' | 'caza' | 'huida' | 'regreso';

/** Algo que se mueve de celda en celda: va de "celda" a "destino" con avance 0..1. */
export interface Movil {
  celda: number;
  destino: number;
  avance: number;
  dir: Dir | null;
}

export interface Jugador extends Movil {
  deseada: Dir | null;
}

export interface Sombra extends Movil {
  id: number;
  personalidad: Personalidad;
  modo: Modo;
  /** Segundos que faltan para salir de la guarida. */
  espera: number;
  inicio: number;
  previa: number;
  pensamiento: Pensamiento | null;
}

export const ORDEN: Personalidad[] = ['rastreadora', 'emboscadora', 'errante', 'estratega'];
const PUNTOS_LUZ = 10;
const PUNTOS_BENGALA = 50;
const VIDA_EXTRA = 10000;

/** Generador pseudoaleatorio con semilla (mulberry32), para partidas reproducibles. */
export function crearAzar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Opciones {
  semilla?: number;
  record?: number;
  algoritmo?: Algoritmo;
  profundidad?: number;
}

export class Juego {
  fase: Fase = 'menu';
  nivel = 0;
  puntos = 0;
  record: number;
  vidas = 3;
  /** Segundos restantes de la bengala (0 = apagada). */
  bengala = 0;
  /** Segundos que lleva la fase actual. */
  tiempoFase = 0;
  algoritmo: Algoritmo;
  profundidad: number;
  lab!: Laberinto;
  cerebros!: Cerebros;
  jugador!: Jugador;
  sombras: Sombra[] = [];
  eventos: Evento[] = [];
  private combo = 0;
  private vidaExtraDada = false;
  private readonly azar: () => number;

  constructor(opciones: Opciones = {}) {
    this.azar = crearAzar(opciones.semilla ?? Date.now());
    this.record = opciones.record ?? 0;
    this.algoritmo = opciones.algoritmo ?? 'minimax';
    this.profundidad = opciones.profundidad ?? 6;
    this.cargarNivel(0);
  }

  // ------------------------------------------------------------ partida

  iniciar(): void {
    this.puntos = 0;
    this.vidas = 3;
    this.vidaExtraDada = false;
    this.cargarNivel(0);
    this.cambiarFase('listo');
    this.eventos.push('inicio');
  }

  dirigir(dir: Dir): void {
    const j = this.jugador;
    j.deseada = dir;
    // Dar media vuelta a mitad de camino es inmediato.
    if (j.dir && dir === OPUESTA[j.dir] && j.destino !== j.celda) {
      [j.celda, j.destino] = [j.destino, j.celda];
      j.avance = 1 - j.avance;
      j.dir = dir;
    }
  }

  alternarPausa(): void {
    if (this.fase === 'jugando') this.cambiarFase('pausa');
    else if (this.fase === 'pausa') this.fase = 'jugando';
  }

  /** Velocidades en celdas por segundo. */
  velocidad(quien: 'jugador' | Modo): number {
    const n = Math.min(this.nivel, 6);
    switch (quien) {
      case 'jugador': return 7 + n * 0.15;
      case 'caza': return 5.6 + n * 0.3;
      case 'huida': return 3.6;
      case 'regreso': return 12;
      default: return 4;
    }
  }

  duracionBengala(): number {
    return Math.max(3, 8 - this.nivel);
  }

  // ------------------------------------------------------------ bucle

  actualizar(dt: number): void {
    dt = Math.min(dt, 0.05);   // si la pestaña se durmió, no saltar de golpe
    this.tiempoFase += dt;

    switch (this.fase) {
      case 'listo':
        if (this.tiempoFase >= 1.8) this.cambiarFase('jugando');
        return;
      case 'muriendo':
        if (this.tiempoFase >= 1.6) this.trasMorir();
        return;
      case 'nivelCompleto':
        if (this.tiempoFase >= 2) {
          this.cargarNivel(this.nivel + 1);
          this.cambiarFase('listo');
        }
        return;
      case 'jugando':
        break;
      default:
        return;
    }

    if (this.bengala > 0) {
      this.bengala = Math.max(0, this.bengala - dt);
      if (this.bengala === 0) {
        for (const s of this.sombras) if (s.modo === 'huida') s.modo = 'caza';
      }
    }

    this.mover(this.jugador, this.velocidad('jugador'), dt, () => this.elegirJugador());
    if (this.fase !== 'jugando') return;   // pudo terminar el nivel al comer la última luz

    for (const s of this.sombras) {
      if (s.modo === 'guarida') {
        s.espera -= dt;
        if (s.espera <= 0) s.modo = 'saliendo';
        continue;
      }
      this.mover(s, this.velocidad(s.modo), dt, () => this.elegirSombra(s));
    }
    this.revisarChoques();
  }

  /** Posición continua (en celdas) para dibujar. */
  posicion(m: Movil): { x: number; y: number } {
    const lab = this.lab;
    return {
      x: lab.x(m.celda) + (lab.x(m.destino) - lab.x(m.celda)) * m.avance,
      y: lab.y(m.celda) + (lab.y(m.destino) - lab.y(m.celda)) * m.avance,
    };
  }

  // ------------------------------------------------------------ interno

  private cambiarFase(fase: Fase): void {
    this.fase = fase;
    this.tiempoFase = 0;
  }

  private cargarNivel(n: number): void {
    this.nivel = n;
    this.lab = crearNivel(n);
    this.cerebros = new Cerebros(this.lab);
    this.bengala = 0;
    this.reubicar();
    if (n > 0) this.eventos.push('nivel');
  }

  /** Vuelve a poner a todos en su lugar (al empezar un nivel o tras perder una vida). */
  private reubicar(): void {
    const lab = this.lab;
    this.jugador = { celda: lab.inicio, destino: lab.inicio, avance: 0, dir: null, deseada: null };
    const factor = Math.pow(0.85, this.nivel);
    this.sombras = ORDEN.map((personalidad, id) => {
      const inicio = lab.guarida[id % lab.guarida.length];
      return {
        id, personalidad, inicio,
        celda: inicio, destino: inicio, avance: 0, dir: null, previa: -1,
        modo: 'guarida' as Modo,
        espera: (1 + id * 2.5) * factor,
        pensamiento: null,
      };
    });
    this.bengala = 0;
  }

  private mover(m: Movil, velocidad: number, dt: number, elegir: () => number): void {
    let resto = velocidad * dt;
    let pasos = 0;
    while (resto > 0 && pasos++ < 4) {
      if (m.destino === m.celda) {
        const siguiente = elegir();
        if (this.fase !== 'jugando' || siguiente === m.celda) return;
        this.fijarDestino(m, siguiente);
      }
      const falta = 1 - m.avance;
      if (resto < falta) {
        m.avance += resto;
        return;
      }
      resto -= falta;
      const anterior = m.celda;
      m.celda = m.destino;
      m.avance = 0;
      if ('previa' in m) (m as Sombra).previa = anterior;
      const siguiente = elegir();
      if (this.fase !== 'jugando' || siguiente === m.celda) {
        m.destino = m.celda;
        return;
      }
      this.fijarDestino(m, siguiente);
    }
  }

  private fijarDestino(m: Movil, destino: number): void {
    m.dir = this.lab.direccion(m.celda, destino) ?? m.dir;
    m.destino = destino;
  }

  private elegirJugador(): number {
    const j = this.jugador;
    this.comer(j.celda);
    if (j.deseada) {
      const s = this.lab.paso(j.celda, j.deseada, 'jugador');
      if (s >= 0) return s;
    }
    if (j.dir) {
      const s = this.lab.paso(j.celda, j.dir, 'jugador');
      if (s >= 0) return s;
    }
    return j.celda;
  }

  private comer(celda: number): void {
    const lab = this.lab;
    if (lab.luces.delete(celda)) {
      this.sumar(PUNTOS_LUZ);
      this.eventos.push('luz');
    } else if (lab.bengalas.delete(celda)) {
      this.sumar(PUNTOS_BENGALA);
      this.encenderBengala();
    }
    if (lab.luces.size === 0 && lab.bengalas.size === 0) {
      this.cambiarFase('nivelCompleto');
      this.eventos.push('nivel');
    }
  }

  private encenderBengala(): void {
    this.bengala = this.duracionBengala();
    this.combo = 0;
    this.eventos.push('bengala');
    for (const s of this.sombras) {
      if (s.modo !== 'caza') continue;
      s.modo = 'huida';
      // Dan media vuelta al ver la luz.
      if (s.destino !== s.celda) {
        [s.celda, s.destino] = [s.destino, s.celda];
        s.avance = 1 - s.avance;
        s.dir = s.dir && OPUESTA[s.dir];
      }
    }
  }

  private elegirSombra(s: Sombra): number {
    const lab = this.lab;
    const c = this.cerebros;
    let p: Pensamiento;
    switch (s.modo) {
      case 'saliendo':
        if (s.celda === lab.salida) {
          s.modo = this.bengala > 0 ? 'huida' : 'caza';
          return this.elegirSombra(s);
        }
        p = c.irA(s.celda, lab.salida, s.previa, 'Saliendo de la guarida');
        break;
      case 'regreso':
        if (s.celda === s.inicio) {
          s.modo = 'guarida';
          s.espera = 1.2;
          return s.celda;
        }
        p = c.irA(s.celda, s.inicio, s.previa, 'Volviendo a la guarida');
        break;
      case 'huida':
        p = c.huir(s.celda, s.previa, this.jugador.celda, this.azar);
        break;
      case 'caza':
        p = c.cazar(s.id, s.personalidad, s.celda, s.previa, {
          jugador: this.jugador.celda,
          dirJugador: this.jugador.dir,
          algoritmo: this.algoritmo,
          profundidad: this.profundidad,
          azar: this.azar,
        });
        break;
      default:
        return s.celda;
    }
    s.pensamiento = p;
    return p.siguiente;
  }

  private revisarChoques(): void {
    const pj = this.posicion(this.jugador);
    for (const s of this.sombras) {
      if (s.modo === 'guarida' || s.modo === 'regreso') continue;
      const ps = this.posicion(s);
      if (Math.hypot(pj.x - ps.x, pj.y - ps.y) > 0.6) continue;
      if (s.modo === 'huida') {
        this.sumar(200 * 2 ** this.combo);
        this.combo = Math.min(this.combo + 1, 3);
        s.modo = 'regreso';
        this.eventos.push('atrapa');
      } else {
        this.cambiarFase('muriendo');
        this.eventos.push('muerte');
        return;
      }
    }
  }

  private trasMorir(): void {
    this.vidas -= 1;
    if (this.vidas <= 0) {
      this.cambiarFase('fin');
      this.eventos.push('fin');
      return;
    }
    this.reubicar();
    this.cambiarFase('listo');
  }

  private sumar(n: number): void {
    this.puntos += n;
    if (this.puntos > this.record) this.record = this.puntos;
    if (!this.vidaExtraDada && this.puntos >= VIDA_EXTRA) {
      this.vidaExtraDada = true;
      this.vidas += 1;
      this.eventos.push('vida');
    }
  }
}
