import { Juego, ORDEN } from './juego/estado';
import type { Dir } from './juego/laberinto';
import type { Algoritmo } from './ia/adversario';
import { PERFILES } from './ia/sombras';
import { Dibujo } from './vista/dibujo';
import { Sonido } from './vista/sonido';
import { cambiarIdioma, idiomaInicial, t, type Idioma } from './i18n';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const guardado = {
  leer: (clave: string) => { try { return localStorage.getItem(`luciernaga.${clave}`); } catch { return null; } },
  escribir: (clave: string, valor: string) => { try { localStorage.setItem(`luciernaga.${clave}`, valor); } catch { /* modo privado */ } },
};

const selectorAlgoritmo = $<HTMLSelectElement>('algoritmo');
selectorAlgoritmo.value = guardado.leer('algoritmo') === 'expectimax' ? 'expectimax' : 'minimax';

const juego = new Juego({
  record: Number(guardado.leer('record')) || 0,
  algoritmo: selectorAlgoritmo.value as Algoritmo,
});
const lienzo = $<HTMLCanvasElement>('lienzo');
const dibujo = new Dibujo(lienzo);
const sonido = new Sonido();
sonido.silencio = guardado.leer('silencio') === '1';
let depuracion = false;

// ------------------------------------------------------------ menú

function listarSombras(): void {
  $('lista-sombras').replaceChildren(...ORDEN.map((p) => {
    const textos = t().sombras[p];
    const li = document.createElement('li');
    li.style.setProperty('--color', PERFILES[p].color);
    li.innerHTML = '<strong></strong> <small></small>';
    li.querySelector('strong')!.textContent = textos.nombre;
    li.querySelector('small')!.textContent = `${textos.algoritmo}. ${textos.descripcion}`;
    return li;
  }));
}

// ------------------------------------------------------------ idioma

/** Pone en la página los textos del idioma elegido. */
function aplicarIdioma(nuevo: Idioma): void {
  cambiarIdioma(nuevo);
  guardado.escribir('idioma', nuevo);
  const textos = t() as unknown as Record<string, string>;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => { el.textContent = textos[el.dataset.t!]; });
  document.querySelectorAll<HTMLElement>('[data-titulo]').forEach((el) => {
    el.title = textos[el.dataset.titulo!];
    el.setAttribute('aria-label', textos[el.dataset.titulo!]);
  });
  $('controles').innerHTML = t().controles;   // texto fijo nuestro, con <kbd>
  document.querySelectorAll<HTMLButtonElement>('[data-idioma]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.idioma === nuevo));
  });
  listarSombras();
  if (depuracion) actualizarPanel();
}
document.querySelectorAll<HTMLButtonElement>('[data-idioma]').forEach((b) => {
  b.addEventListener('click', () => aplicarIdioma(b.dataset.idioma as Idioma));
});

const menu = $('menu');
function empezar(): void {
  sonido.activar();
  juego.algoritmo = selectorAlgoritmo.value as Algoritmo;
  guardado.escribir('algoritmo', juego.algoritmo);
  juego.iniciar();
  menu.hidden = true;
  lienzo.focus();
}
$('jugar').addEventListener('click', empezar);

// ------------------------------------------------------------ controles

const TECLAS: Record<string, Dir> = {
  ArrowUp: 'arriba', ArrowDown: 'abajo', ArrowLeft: 'izquierda', ArrowRight: 'derecha',
  w: 'arriba', s: 'abajo', a: 'izquierda', d: 'derecha',
};

function alternarDepuracion(): void {
  depuracion = !depuracion;
  $('panel-ia').hidden = !depuracion;
  $('btn-ia').setAttribute('aria-pressed', String(depuracion));
  if (depuracion) actualizarPanel();
  ajustar();
}
function alternarSonido(): void {
  sonido.silencio = !sonido.silencio;
  guardado.escribir('silencio', sonido.silencio ? '1' : '0');
  $('btn-sonido').textContent = sonido.silencio ? '🔇' : '🔊';
}
$('btn-sonido').textContent = sonido.silencio ? '🔇' : '🔊';
$('btn-ia').addEventListener('click', alternarDepuracion);
$('btn-sonido').addEventListener('click', alternarSonido);
$('btn-pausa').addEventListener('click', () => juego.alternarPausa());

document.addEventListener('keydown', (e) => {
  if (e.target instanceof Element && e.target.closest('select')) return;
  const tecla = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (tecla === 'Enter' || tecla === ' ') {
    if (!menu.hidden) { e.preventDefault(); empezar(); return; }
    if (juego.fase === 'fin') { e.preventDefault(); empezar(); return; }
  }
  if (!menu.hidden) return;
  // "d" mueve a la derecha (WASD), así que la vista de la IA usa la tecla I.
  if (tecla === 'p' || tecla === 'Escape') { juego.alternarPausa(); return; }
  if (tecla === 'm') { alternarSonido(); return; }
  if (tecla === 'i') { alternarDepuracion(); return; }
  const dir = TECLAS[tecla];
  if (dir) {
    e.preventDefault();
    juego.dirigir(dir);
  }
});

// Deslizar el dedo en pantallas táctiles.
let toque: { x: number; y: number } | null = null;
lienzo.addEventListener('pointerdown', (e) => { toque = { x: e.clientX, y: e.clientY }; });
lienzo.addEventListener('pointermove', (e) => {
  if (!toque) return;
  const dx = e.clientX - toque.x;
  const dy = e.clientY - toque.y;
  if (Math.hypot(dx, dy) < 24) return;
  juego.dirigir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : (dy > 0 ? 'abajo' : 'arriba'));
  toque = { x: e.clientX, y: e.clientY };
});
addEventListener('pointerup', () => { toque = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden && juego.fase === 'jugando') juego.alternarPausa(); });

// ------------------------------------------------------------ pantalla

// Espacio que se reserva para el panel de la IA cuando está abierto.
const PANEL = { ancho: 330, alto: 250 };   // alto: el que usa arriba (ver .panel-ia.arriba)
let dprDibujado = devicePixelRatio;   // para notar cambios de zoom
function ajustar(): void {
  const ancho = Math.min(PANEL.ancho, innerWidth - 24);
  dprDibujado = devicePixelRatio;
  const lugar = dibujo.ajustar(innerWidth, innerHeight, juego.lab, depuracion ? { ancho, alto: PANEL.alto } : undefined);
  const panel = $('panel-ia');
  panel.classList.toggle('al-lado', lugar === 'lado');
  panel.classList.toggle('arriba', lugar === 'arriba');
}
addEventListener('resize', ajustar);
ajustar();

const pensamientos = $('pensamientos');
function actualizarPanel(): void {
  pensamientos.replaceChildren(...juego.sombras.map((s) => {
    const li = document.createElement('li');
    li.style.setProperty('--color', PERFILES[s.personalidad].color);
    li.innerHTML = '<strong></strong> <span class="modo"></span><br><span class="detalle"></span>';
    li.querySelector('strong')!.textContent = t().sombras[s.personalidad].nombre;
    li.querySelector('.modo')!.textContent = `· ${t().modos[s.modo]}`;
    li.querySelector('.detalle')!.textContent = s.modo === 'guarida' || !s.pensamiento ? '' : t().detalle(s.pensamiento.detalle);
    return li;
  }));
}

let anterior = performance.now();
let ultimoPanel = 0;
let labDibujado = juego.lab;
function cuadro(ahora: number): void {
  const dt = (ahora - anterior) / 1000;
  anterior = ahora;
  juego.actualizar(dt);

  for (const e of juego.eventos.splice(0)) {
    sonido.reproducir(e);
    if (e === 'fin' || e === 'nivel') guardado.escribir('record', String(juego.record));
  }
  // Nuevo nivel (puede cambiar el tamaño) o cambio de zoom / de pantalla, que no
  // siempre dispara "resize" pero cambia la densidad de píxeles.
  if (juego.lab !== labDibujado || devicePixelRatio !== dprDibujado) {
    labDibujado = juego.lab;
    ajustar();
  }
  $('btn-pausa').setAttribute('aria-pressed', String(juego.fase === 'pausa'));
  dibujo.dibujar(juego, ahora / 1000, depuracion);
  if (depuracion && ahora - ultimoPanel > 200) {
    ultimoPanel = ahora;
    actualizarPanel();
  }
  requestAnimationFrame(cuadro);
}
requestAnimationFrame(cuadro);

// Solo en desarrollo: acceso desde la consola para depurar (window.__juego).
if (import.meta.env.DEV) Object.assign(window, { __juego: juego });

aplicarIdioma(idiomaInicial(guardado.leer('idioma')));
