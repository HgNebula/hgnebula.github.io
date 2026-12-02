# Stelario

Portafolio interactivo de proyectos con forma de observatorio estelar. Cada proyecto es una estrella; las estrellas se agrupan en constelaciones.

## Arrancar
    npm install
    npm run dev        # http://localhost:5173
    npm run build      # genera dist/ (sitio estático)

## Añadir un proyecto
Edita `src/data/estrellas.json`: en una estrella con `"proyecto": null` (espacio libre) pon el objeto del proyecto.
- `privada: true` oculta los enlaces y muestra la etiqueta "privada". Úsalo para lo que venga del trabajo.
- `brillo` (0 a 1) es la actividad del proyecto y solo afecta al tamaño del halo.
- Enlace directo a una ficha: `/#rigel`, `/#mintaka`.

## Stack
Vite, React, TypeScript, Three.js (react-three-fiber, drei, postprocessing).

## Publicación

El sitio se publica solo en **https://hgnebula.github.io** con GitHub Pages: cada push a `main` ejecuta `.github/workflows/pages.yml`, que compila con Vite y despliega la carpeta `dist`. En el repositorio hay que tener **Settings → Pages → Source = GitHub Actions**.

- `index.html`: portafolio principal, un pueblo en pixel art de fondo con el contenido que se desliza encima (ver "Pueblo").
- `nivel.html`: el nivel de plataformas anterior.
- `clasico.html`: portafolio clásico en texto (rápido e indexable).
- `stelario.html`: observatorio 3D con los proyectos como estrellas.

## Temas

La página `clasico.html` tiene dos temas: **retro** (estilo de 16 bits, por defecto) y **clásico** (vidrio oscuro). Se cambia con el enlace del pie y se recuerda en el navegador (`localStorage`, clave `tema`). El fondo retro se dibuja por código en `src/retro.js` (sin imágenes), con arte original; los estilos están en `src/retro.css` y todos van bajo `html.retro`.

## Pueblo (`index.html`, página de inicio)

El fondo es un canvas fijo (`src/pueblo/mundo.js`): un pueblo dibujado por código con piezas de Pixel Crawler, con ciclo de día y noche ligado al scroll, aldeanos, enemigos y un héroe que recorre el mapa solo. El contenido entra y sale con animaciones al hacer scroll (`src/pueblo/escena.js`) y la sección "Mi equipo" es un inventario con las tecnologías. La interfaz (marcos, botones, casillas y cursor) sale del pack Mana Soul GUI. Los assets están en `public/pueblo/`.

Créditos: arte **Pixel Crawler** (Anokolisa, solo las piezas usadas; ver `public/pueblo/pack/Terms.txt`), interfaz **tiny RPG Mana Soul GUI** (tiopalada, CC0), logos de **Devicon** (MIT) y fuente **Pixelify Sans** (OFL).

## Nivel (`nivel.html`)

Versión interactiva del portafolio como un nivel de plataformas de 16 bits: el scroll avanza al personaje por un mundo con paralaje (el cielo pasa de día a noche), hay anillos que girar y recoger, enemigos que se aplastan saltando (espacio, ↑ o toque) y las secciones aparecen como estaciones del recorrido. El personaje y todos los sprites son **provisionales y originales** (dibujados por código en `src/nivel.js`). Pensado para cambiarlos por arte propio.

## Fondo animado (`fondo.html`)

Versión del portafolio sobre un fondo de 16 bits que **corre solo**, como un video: el personaje avanza por un mundo infinito con paralaje (el cielo pasa de día a noche), salta, recoge anillos y aplasta enemigos sin que nadie lo toque. El scroll de la página **no afecta al fondo**: solo muestra el contenido encima. Botón «Pausar fondo» y respeto de «reducir movimiento».

- Motor: `src/fondo.js` (no depende del arte). Arte original, dibujado por código: `src/arte-original.js`.
- El terreno se arma encadenando bloques de 256×256 con alturas compatibles y se genera sin fin.
