import type { Evento } from '../juego/estado';

// Efectos de sonido sintetizados con Web Audio (sin archivos de audio).

export class Sonido {
  private ctx: AudioContext | null = null;
  private alternar = false;
  silencio = false;

  /** El navegador solo permite crear audio tras una acción del usuario. */
  activar(): void {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  reproducir(e: Evento): void {
    if (this.silencio || !this.ctx) return;
    switch (e) {
      case 'luz':
        this.alternar = !this.alternar;
        this.tono(this.alternar ? 880 : 990, 0.05, 'triangle', 0.05);
        break;
      case 'bengala':
        this.barrido(300, 1200, 0.45, 'sawtooth', 0.06);
        break;
      case 'atrapa':
        [523, 659, 784, 1047].forEach((f, i) => this.tono(f, 0.09, 'square', 0.05, i * 0.06));
        break;
      case 'muerte':
        this.barrido(700, 90, 1.1, 'triangle', 0.09);
        break;
      case 'vida':
        [784, 988, 1175].forEach((f, i) => this.tono(f, 0.12, 'sine', 0.08, i * 0.1));
        break;
      case 'nivel':
        [392, 523, 659, 784, 1047].forEach((f, i) => this.tono(f, 0.14, 'triangle', 0.07, i * 0.1));
        break;
      case 'inicio':
        [330, 392, 494, 659, 587, 784].forEach((f, i) => this.tono(f, 0.16, 'sine', 0.07, i * 0.13));
        break;
      case 'fin':
        [392, 330, 262, 196].forEach((f, i) => this.tono(f, 0.25, 'triangle', 0.08, i * 0.22));
        break;
    }
  }

  private tono(frecuencia: number, duracion: number, forma: OscillatorType, volumen: number, retraso = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + retraso;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = forma;
    osc.frequency.setValueAtTime(frecuencia, t);
    g.gain.setValueAtTime(volumen, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duracion + 0.02);
  }

  private barrido(desde: number, hasta: number, duracion: number, forma: OscillatorType, volumen: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = forma;
    osc.frequency.setValueAtTime(desde, t);
    osc.frequency.exponentialRampToValueAtTime(hasta, t + duracion);
    g.gain.setValueAtTime(volumen, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duracion + 0.02);
  }
}
