// Representación del laberinto como grafo de celdas.
//
// Formato de los mapas (una cadena por fila):
//   #  muro              .  luz (punto que se recoge)
//   o  bengala           (espacio)  pasillo vacío
//   L  inicio de la luciérnaga
//   S  guarida de las sombras (también es pasillo)
//   -  puerta de la guarida (solo la cruzan las sombras)

export type Dir = 'arriba' | 'abajo' | 'izquierda' | 'derecha';

export const DIRECCIONES: readonly Dir[] = ['arriba', 'izquierda', 'abajo', 'derecha'];
export const DELTA: Record<Dir, { dx: number; dy: number }> = {
  arriba: { dx: 0, dy: -1 },
  abajo: { dx: 0, dy: 1 },
  izquierda: { dx: -1, dy: 0 },
  derecha: { dx: 1, dy: 0 },
};
export const OPUESTA: Record<Dir, Dir> = { arriba: 'abajo', abajo: 'arriba', izquierda: 'derecha', derecha: 'izquierda' };

export type Tipo = 'muro' | 'pasillo' | 'puerta';

/** Quién se mueve: la luciérnaga no cruza la puerta de la guarida. */
export type Quien = 'jugador' | 'sombra';

export class Laberinto {
  readonly ancho: number;
  readonly alto: number;
  readonly tipos: Tipo[];
  readonly luces = new Set<number>();
  readonly bengalas = new Set<number>();
  readonly guarida: number[] = [];
  readonly puertas: number[] = [];
  readonly inicio: number;
  /** Celda justo afuera de la puerta, donde las sombras empiezan a cazar. */
  readonly salida: number;
  private readonly vecinosCache: Record<Quien, number[][]>;

  constructor(readonly nombre: string, mapa: readonly string[]) {
    this.alto = mapa.length;
    this.ancho = mapa[0]?.length ?? 0;
    this.tipos = new Array(this.ancho * this.alto);
    let inicio = -1;

    mapa.forEach((fila, y) => {
      if (fila.length !== this.ancho) throw new Error(`${nombre}: la fila ${y} mide ${fila.length}, se esperaba ${this.ancho}`);
      [...fila].forEach((c, x) => {
        const i = this.indice(x, y);
        this.tipos[i] = c === '#' ? 'muro' : c === '-' ? 'puerta' : 'pasillo';
        if (c === '.') this.luces.add(i);
        else if (c === 'o') this.bengalas.add(i);
        else if (c === 'L') inicio = i;
        else if (c === 'S') this.guarida.push(i);
        else if (c === '-') this.puertas.push(i);
        else if (c !== '#' && c !== ' ') throw new Error(`${nombre}: carácter desconocido "${c}" en (${x}, ${y})`);
      });
    });

    if (inicio < 0) throw new Error(`${nombre}: falta el inicio "L"`);
    if (!this.guarida.length || !this.puertas.length) throw new Error(`${nombre}: falta la guarida "S" o su puerta "-"`);
    this.inicio = inicio;

    this.vecinosCache = { jugador: [], sombra: [] };
    for (let i = 0; i < this.tipos.length; i++) {
      this.vecinosCache.jugador.push(this.calcularVecinos(i, 'jugador'));
      this.vecinosCache.sombra.push(this.calcularVecinos(i, 'sombra'));
    }

    const puerta = this.puertas[0];
    const afuera = this.vecinos(puerta, 'sombra').find((v) => !this.guarida.includes(v) && this.tipos[v] === 'pasillo');
    if (afuera === undefined) throw new Error(`${nombre}: la puerta no da a ningún pasillo`);
    this.salida = afuera;
  }

  get celdas(): number {
    return this.tipos.length;
  }

  indice(x: number, y: number): number {
    return y * this.ancho + x;
  }

  x(i: number): number {
    return i % this.ancho;
  }

  y(i: number): number {
    return Math.floor(i / this.ancho);
  }

  dentro(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.ancho && y < this.alto;
  }

  transitable(i: number, quien: Quien): boolean {
    const t = this.tipos[i];
    return t === 'pasillo' || (t === 'puerta' && quien === 'sombra');
  }

  enGuarida(i: number): boolean {
    return this.guarida.includes(i) || this.puertas.includes(i);
  }

  /** Celda vecina en una dirección, o -1 si no se puede pasar. */
  paso(i: number, dir: Dir, quien: Quien): number {
    const { dx, dy } = DELTA[dir];
    const x = this.x(i) + dx;
    const y = this.y(i) + dy;
    if (!this.dentro(x, y)) return -1;
    const j = this.indice(x, y);
    return this.transitable(j, quien) ? j : -1;
  }

  vecinos(i: number, quien: Quien): number[] {
    return this.vecinosCache[quien][i];
  }

  /** Dirección para ir de una celda a otra vecina. */
  direccion(desde: number, hasta: number): Dir | null {
    const dx = this.x(hasta) - this.x(desde);
    const dy = this.y(hasta) - this.y(desde);
    for (const d of DIRECCIONES) if (DELTA[d].dx === dx && DELTA[d].dy === dy) return d;
    return null;
  }

  distanciaManhattan(a: number, b: number): number {
    return Math.abs(this.x(a) - this.x(b)) + Math.abs(this.y(a) - this.y(b));
  }

  private calcularVecinos(i: number, quien: Quien): number[] {
    if (!this.transitable(i, quien)) return [];
    return DIRECCIONES.map((d) => this.paso(i, d, quien)).filter((j) => j >= 0);
  }
}
