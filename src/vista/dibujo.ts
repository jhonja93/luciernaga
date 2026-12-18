import type { Juego, Sombra } from '../juego/estado';
import type { Laberinto } from '../juego/laberinto';
import { PERFILES } from '../ia/sombras';
import { t as textos } from '../i18n';

// Todo se dibuja con formas generadas en el lienzo: no hay imágenes externas.

const COLORES = {
  cielo1: '#070b1f',
  cielo2: '#0e1638',
  seto: '#1d4d3c',
  setoBorde: '#3f9f74',
  luz: '#fff3b0',
  bengala: '#ffd84a',
  luciernaga: '#d9ff5a',
  huida: '#9fb4ff',
};

export class Dibujo {
  private ctx: CanvasRenderingContext2D;
  /** Tamaño de una celda en píxeles CSS. */
  celda = 24;
  private origenX = 0;
  private origenY = 0;
  private fondo: HTMLCanvasElement | null = null;
  private fondoDe: Laberinto | null = null;
  private estrellas: { x: number; y: number; r: number; f: number }[] = [];

  constructor(private readonly lienzo: HTMLCanvasElement) {
    this.ctx = lienzo.getContext('2d')!;
    for (let i = 0; i < 90; i++) this.estrellas.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.3, f: Math.random() * 6 });
  }

  /**
   * Ajusta el lienzo al espacio disponible, dejando lugar para el marcador y,
   * si está abierto, para el panel de la IA: a un lado o arriba, según dónde
   * quede más grande el tablero. Devuelve dónde debe ir el panel.
   */
  ajustar(ancho: number, alto: number, lab: Laberinto, panel?: { ancho: number; alto: number }): 'lado' | 'arriba' | null {
    const dpr = window.devicePixelRatio || 1;
    this.lienzo.width = Math.round(ancho * dpr);
    this.lienzo.height = Math.round(alto * dpr);
    this.lienzo.style.width = `${ancho}px`;
    this.lienzo.style.height = `${alto}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fondo = null;

    // Franjas libres: arriba el marcador; abajo el selector de idioma y los botones.
    const arriba = 56, abajo = 58, borde = 12, separacion = 16;
    const celdaPara = (w: number, h: number) => Math.max(8, Math.floor(Math.min(w / lab.ancho, h / lab.alto)));
    // Centra el tablero dentro de un rectángulo.
    const ubicar = (y: number, w: number, h: number) => {
      this.celda = celdaPara(w, h);
      this.origenX = Math.floor((w - this.celda * lab.ancho) / 2);
      this.origenY = y + Math.floor((h - this.celda * lab.alto) / 2);
    };

    if (!panel) {
      ubicar(arriba, ancho, alto - arriba - abajo);
      return null;
    }
    const anchoLado = ancho - panel.ancho - separacion - borde;
    const altoArriba = alto - arriba - panel.alto - separacion - abajo;
    // A un lado se lee mejor: se prefiere salvo que arriba el tablero salga claramente más grande.
    if (celdaPara(anchoLado, alto - arriba - abajo) * 1.15 >= celdaPara(ancho, altoArriba)) {
      ubicar(arriba, anchoLado, alto - arriba - abajo);
      return 'lado';
    }
    ubicar(arriba + panel.alto + separacion, ancho, altoArriba);
    return 'arriba';
  }

  dibujar(j: Juego, t: number, depuracion: boolean): void {
    const { ctx } = this;
    const w = this.lienzo.width / (window.devicePixelRatio || 1);
    const h = this.lienzo.height / (window.devicePixelRatio || 1);
    this.cielo(w, h, t);
    if (this.fondoDe !== j.lab || !this.fondo) this.prepararFondo(j.lab);
    ctx.drawImage(this.fondo!, this.origenX, this.origenY, this.celda * j.lab.ancho, this.celda * j.lab.alto);

    if (depuracion) this.depuracion(j);
    this.luces(j, t);
    for (const s of j.sombras) this.sombra(j, s, t);
    this.luciernaga(j, t);
    this.marcador(j, w);
    this.mensajes(j, t);
  }

  // ------------------------------------------------------------ escenario

  private cielo(w: number, h: number, t: number): void {
    const { ctx } = this;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, COLORES.cielo1);
    g.addColorStop(1, COLORES.cielo2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (const e of this.estrellas) {
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.5 + e.f);
      ctx.fillStyle = '#cfd8ff';
      ctx.fillRect(e.x * w, e.y * h, e.r, e.r);
    }
    ctx.globalAlpha = 1;
  }

  /** Dibuja los setos una sola vez por nivel en un lienzo aparte. */
  private prepararFondo(lab: Laberinto): void {
    const c = this.celda;
    const dpr = window.devicePixelRatio || 1;
    const f = document.createElement('canvas');
    f.width = lab.ancho * c * dpr;
    f.height = lab.alto * c * dpr;
    const ctx = f.getContext('2d')!;
    ctx.scale(dpr, dpr);
    const muro = (x: number, y: number) => lab.dentro(x, y) && lab.tipos[lab.indice(x, y)] === 'muro';

    for (let y = 0; y < lab.alto; y++) {
      for (let x = 0; x < lab.ancho; x++) {
        const tipo = lab.tipos[lab.indice(x, y)];
        if (tipo === 'puerta') {
          ctx.fillStyle = 'rgba(180, 140, 255, 0.55)';
          ctx.fillRect(x * c + 2, y * c + c * 0.42, c - 4, c * 0.16);
          continue;
        }
        if (tipo !== 'muro') continue;
        // Seto: bloque redondeado que se une con sus vecinos.
        const m = c * 0.14;
        const izq = muro(x - 1, y) ? 0 : m;
        const der = muro(x + 1, y) ? 0 : m;
        const arr = muro(x, y - 1) ? 0 : m;
        const aba = muro(x, y + 1) ? 0 : m;
        ctx.fillStyle = COLORES.seto;
        ctx.beginPath();
        ctx.roundRect(x * c + izq, y * c + arr, c - izq - der, c - arr - aba, c * 0.22);
        ctx.fill();
      }
    }
    // Borde luminoso de los setos.
    ctx.strokeStyle = COLORES.setoBorde;
    ctx.lineWidth = Math.max(1, c * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = 0; y < lab.alto; y++) {
      for (let x = 0; x < lab.ancho; x++) {
        if (!muro(x, y)) continue;
        const m = c * 0.14;
        if (!muro(x, y - 1)) { ctx.moveTo(x * c + (muro(x - 1, y) ? 0 : m), y * c + m); ctx.lineTo((x + 1) * c - (muro(x + 1, y) ? 0 : m), y * c + m); }
        if (!muro(x, y + 1)) { ctx.moveTo(x * c + (muro(x - 1, y) ? 0 : m), (y + 1) * c - m); ctx.lineTo((x + 1) * c - (muro(x + 1, y) ? 0 : m), (y + 1) * c - m); }
        if (!muro(x - 1, y)) { ctx.moveTo(x * c + m, y * c + (muro(x, y - 1) ? 0 : m)); ctx.lineTo(x * c + m, (y + 1) * c - (muro(x, y + 1) ? 0 : m)); }
        if (!muro(x + 1, y)) { ctx.moveTo((x + 1) * c - m, y * c + (muro(x, y - 1) ? 0 : m)); ctx.lineTo((x + 1) * c - m, (y + 1) * c - (muro(x, y + 1) ? 0 : m)); }
      }
    }
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    this.fondo = f;
    this.fondoDe = lab;
  }

  private centro(x: number, y: number): [number, number] {
    return [this.origenX + (x + 0.5) * this.celda, this.origenY + (y + 0.5) * this.celda];
  }

  private luces(j: Juego, t: number): void {
    const { ctx, celda: c } = this;
    const lab = j.lab;
    ctx.fillStyle = COLORES.luz;
    for (const i of lab.luces) {
      const [x, y] = this.centro(lab.x(i), lab.y(i));
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, c * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const i of lab.bengalas) {
      const [x, y] = this.centro(lab.x(i), lab.y(i));
      const pulso = 0.75 + 0.25 * Math.sin(t * 6);
      this.brillo(x, y, c * 0.9 * pulso, 'rgba(255, 216, 74, 0.45)');
      ctx.fillStyle = COLORES.bengala;
      ctx.beginPath();
      // Destello de cuatro puntas.
      const r = c * 0.32 * pulso;
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4 + t;
        const rr = k % 2 ? r * 0.4 : r;
        ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
      }
      ctx.fill();
    }
  }

  private brillo(x: number, y: number, r: number, color: string): void {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // ------------------------------------------------------------ personajes

  private luciernaga(j: Juego, t: number): void {
    const { ctx, celda: c } = this;
    const p = j.posicion(j.jugador);
    const [x, y] = this.centro(p.x, p.y);
    let escala = 1;
    if (j.fase === 'muriendo') escala = Math.max(0, 1 - j.tiempoFase / 1.4);
    if (escala <= 0) return;

    this.brillo(x, y, c * (1.6 + 0.2 * Math.sin(t * 8)) * escala, 'rgba(217, 255, 90, 0.38)');
    const ang = { derecha: 0, abajo: Math.PI / 2, izquierda: Math.PI, arriba: -Math.PI / 2 }[j.jugador.dir ?? 'derecha'];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(escala, escala);
    // Alas que aletean.
    const aleteo = Math.abs(Math.sin(t * 22)) * 0.6 + 0.4;
    ctx.fillStyle = 'rgba(220, 235, 255, 0.55)';
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(-c * 0.02, lado * c * 0.2 * aleteo, c * 0.2, c * 0.11 * aleteo, lado * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cuerpo: cabeza oscura y abdomen luminoso.
    ctx.fillStyle = COLORES.luciernaga;
    ctx.beginPath();
    ctx.ellipse(-c * 0.1, 0, c * 0.22, c * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b3020';
    ctx.beginPath();
    ctx.arc(c * 0.16, 0, c * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b3020';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.beginPath();
    ctx.moveTo(c * 0.22, -c * 0.05); ctx.lineTo(c * 0.36, -c * 0.16);
    ctx.moveTo(c * 0.22, c * 0.05); ctx.lineTo(c * 0.36, c * 0.16);
    ctx.stroke();
    ctx.restore();
  }

  private sombra(j: Juego, s: Sombra, t: number): void {
    const { ctx, celda: c } = this;
    const p = j.posicion(s);
    let [x, y] = this.centro(p.x, p.y);
    if (s.modo === 'guarida') y += Math.sin(t * 4 + s.id) * c * 0.12;
    const perfil = PERFILES[s.personalidad];
    const huye = s.modo === 'huida';
    const parpadeo = huye && j.bengala < 2 && Math.floor(t * 8) % 2 === 0;

    if (s.modo !== 'regreso') {
      // Cuerpo: niebla oscura con un contorno de púas que gira.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * (huye ? 0.5 : 1.6) + s.id);
      const r = c * 0.42;
      ctx.beginPath();
      for (let k = 0; k < 18; k++) {
        const ang = (k / 18) * Math.PI * 2;
        const rr = r * (k % 2 ? 0.72 : 1) * (1 + 0.06 * Math.sin(t * 9 + k));
        ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = huye ? (parpadeo ? '#e8edff' : '#28305e') : '#120c1f';
      ctx.fill();
      ctx.strokeStyle = huye ? COLORES.huida : perfil.color;
      ctx.lineWidth = Math.max(1, c * 0.06);
      ctx.globalAlpha = 0.9;
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Ojos: miran hacia donde se mueven.
    const d = s.dir ? { derecha: [1, 0], izquierda: [-1, 0], arriba: [0, -1], abajo: [0, 1] }[s.dir] : [0, 0];
    const ojo = huye ? (parpadeo ? '#28305e' : '#e8edff') : perfil.color;
    for (const lado of [-1, 1]) {
      const ox = x + lado * c * 0.14 + d[0] * c * 0.06;
      const oy = y - c * 0.04 + d[1] * c * 0.06;
      ctx.fillStyle = ojo;
      ctx.beginPath();
      if (huye) ctx.ellipse(ox, oy, c * 0.07, c * 0.04, 0, 0, Math.PI * 2);
      else ctx.ellipse(ox, oy, c * 0.08, c * 0.1, lado * -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ------------------------------------------------------------ depuración

  private depuracion(j: Juego): void {
    const { ctx, celda: c } = this;
    const lab = j.lab;
    for (const s of j.sombras) {
      const p = s.pensamiento;
      if (!p || s.modo === 'guarida') continue;
      const color = PERFILES[s.personalidad].color;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.1;
      for (const e of p.explorados) ctx.fillRect(this.origenX + lab.x(e) * c + 1, this.origenY + lab.y(e) * c + 1, c - 2, c - 2);
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, c * 0.08);
      ctx.setLineDash([c * 0.25, c * 0.18]);
      ctx.beginPath();
      p.camino.forEach((k, n) => {
        const [x, y] = this.centro(lab.x(k), lab.y(k));
        if (n === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------ textos

  private marcador(j: Juego, w: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#e8ecff';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(textos().puntos(j.puntos), 16, 20);
    ctx.fillStyle = '#9aa6d6';
    ctx.fillText(textos().record(j.record), 16, 40);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8ecff';
    ctx.fillText(textos().nivel(j.nivel + 1, textos().niveles[j.lab.nombre] ?? j.lab.nombre), w / 2, 20);
    // Vidas: pequeñas luciérnagas.
    ctx.textAlign = 'right';
    for (let k = 0; k < j.vidas; k++) {
      const x = w - 20 - k * 22;
      this.brillo(x, 22, 12, 'rgba(217, 255, 90, 0.4)');
      ctx.fillStyle = COLORES.luciernaga;
      ctx.beginPath();
      ctx.arc(x, 22, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private mensajes(j: Juego, t: number): void {
    const m = textos().mensajes[j.fase];
    if (!m) return;
    const { ctx } = this;
    // Centrado sobre el tablero (que puede estar corrido si el panel de la IA está abierto).
    const x0 = this.origenX, ancho = this.celda * j.lab.ancho, cx = x0 + ancho / 2;
    const h = 2 * (this.origenY + (this.celda * j.lab.alto) / 2);
    ctx.fillStyle = 'rgba(7, 11, 31, 0.55)';
    ctx.fillRect(x0, h / 2 - 50, ancho, 100);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3b0';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(m[0], cx, h / 2 - 10);
    if (m[1]) {
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4);
      ctx.fillStyle = '#cfd8ff';
      ctx.font = '500 16px system-ui, sans-serif';
      ctx.fillText(m[1], cx, h / 2 + 24);
      ctx.globalAlpha = 1;
    }
  }
}
