# Luciérnaga

Juego de laberinto para el navegador en el que **cuatro sombras te cazan, y cada una piensa con un algoritmo de inteligencia artificial distinto**. Eres una luciérnaga que debe juntar todas las luces del jardín nocturno. Las bengalas encienden el jardín durante unos segundos: mientras duran, las sombras huyen y puedes atraparlas.

Proyecto de la materia **Inteligencia Artificial** (2016), rehecho y terminado en 2026.

## Cómo se juega

| Tecla | Acción |
|---|---|
| <kbd>←↑↓→</kbd> o <kbd>WASD</kbd> | Moverse (en pantallas táctiles, desliza el dedo) |
| <kbd>P</kbd> o <kbd>Esc</kbd> | Pausa |
| <kbd>I</kbd> | Ver lo que piensa la IA |
| <kbd>M</kbd> | Sonido |

El juego está en **español e inglés**: se cambia con el selector **ES | EN** de la esquina inferior izquierda. La primera vez usa el idioma del navegador y luego recuerda el elegido.

Hay tres jardines (**Jardín**, **Pantano** y **Bosque**). Con cada nivel, las sombras se vuelven más rápidas, salen antes de la guarida y las bengalas duran menos. Se gana una vida extra a los 10 000 puntos, y el récord se guarda en el navegador.

## La inteligencia artificial

| Sombra | Algoritmo | Comportamiento |
|---|---|---|
| **Rastreadora** | A\* | Va por el camino más corto hasta la luciérnaga. |
| **Emboscadora** | A\* hacia un punto adelantado | Apunta a 4 casillas por delante de la luciérnaga para cerrarle el paso. |
| **Errante** | Patrulla aleatoria + A\* | Recorre el jardín y solo persigue cuando la luciérnaga está a 6 pasos o menos. |
| **Estratega** | Minimax con poda alfa-beta o expectimax | Simula varias jugadas de ambos (6 por defecto) y elige el movimiento que mejor la acorrala. |

- **A\*** usa la distancia Manhattan como heurística, que es admisible en una cuadrícula. Encuentra el mismo camino óptimo que Dijkstra explorando menos celdas; las pruebas verifican las dos cosas.
- **Minimax con poda alfa-beta**: la sombra maximiza y la luciérnaga minimiza.
  - La evaluación premia estar cerca de la presa y dejarla con pocas salidas que la alejen. Atraparla vale más cuanto antes ocurra.
  - Las jugadas se ordenan (primero las que acercan o alejan) para que la poda corte antes.
  - Las pruebas comprueban que da el mismo resultado que minimax sin poda, visitando menos de la mitad de los nodos.
- **Expectimax** supone que el jugador no es perfecto: en lugar de esperar la peor respuesta, promedia todas. Se elige en el menú.
- Las distancias que usa la evaluación salen de una tabla calculada con **BFS** (una vez por celda y por nivel), así que cada consulta cuesta O(1).
- **Modo "ver la IA"** (<kbd>I</kbd>): dibuja el camino que planea cada sombra y sombrea las celdas que exploró A\*. Un panel muestra qué está haciendo cada una, cuántos nodos evaluó la Estratega y con qué valor.

## Desarrollo

Requiere [Node.js](https://nodejs.org/) 20 o superior.

```bash
npm install
npm run dev       # servidor de desarrollo en http://localhost:5173
npm test          # pruebas (Vitest)
npm run build     # versión para publicar, en dist/
```

`dist/` es un sitio estático: se puede servir con cualquier servidor web.

### Estructura

```
src/
  juego/laberinto.ts   el laberinto como grafo de celdas
  juego/niveles.ts     los tres jardines (formato de texto)
  juego/estado.ts      reglas: movimiento, puntos, vidas, bengalas y niveles
  ia/busqueda.ts       BFS, Dijkstra, A* y tabla de distancias
  ia/adversario.ts     minimax con poda alfa-beta y expectimax
  ia/sombras.ts        personalidad de cada sombra
  vista/dibujo.ts      dibujo en canvas (todo generado por código, sin imágenes)
  vista/sonido.ts      efectos sintetizados con Web Audio (sin archivos de audio)
  i18n.ts              textos en español e inglés
  main.ts              bucle del juego, controles y menú
test/                  pruebas de los laberintos, la IA, las reglas y las traducciones
```

La lógica del juego no depende de la pantalla: avanza con `actualizar(dt)` y es determinista con una semilla, por eso se puede probar sin navegador.

## Historia del proyecto

La versión de 2016 era un clon de Pac-Man en C++ con Allegro 4. Las sombras elegían en cada cruce la dirección con el camino más corto calculado con Dijkstra; la función se llamaba `moveGhostMinMax`, pero no llegó a implementar minimax. Además, usaba imágenes y sonidos del juego original.

En 2026 se rehízo como un juego original para el navegador, con personajes, laberintos, gráficos y sonidos propios, y con la IA que el proyecto buscaba: A\*, minimax con poda alfa-beta y expectimax. El código de 2016 sigue en el historial de git.

## Autores

- Jhon Barreiro
- josanvel
