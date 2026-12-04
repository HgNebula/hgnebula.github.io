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

## Demos en vivo

Los proyectos pueden tener un botón «Probar demo» con una versión ligera que corre entera en el navegador: el frontend real más un servidor de demo con SQLite en WebAssembly. Se publican en este mismo sitio, bajo `public/demos/`.

- **Mercaderismo**: en [`/demos/mercaderismo/`](https://hgnebula.github.io/demos/mercaderismo/index.html). La API está simulada en TypeScript con SQLite en WebAssembly. Para regenerarla: `npm run demo:mercaderismo`.
- **MintakaRQ**: en [`/demos/mintakarq/`](https://hgnebula.github.io/demos/mintakarq/index.html). Es la API PHP real del proyecto, ejecutada con PHP 8.3 compilado a WebAssembly (php-wasm). Para regenerarla: `npm run demo:mintakarq`.

Conceptos, plan y cómo se implementó: [`docs/DEMOS-EN-VIVO.md`](docs/DEMOS-EN-VIVO.md).

## Temas

La página `clasico.html` tiene dos temas: **retro** (estilo de 16 bits, por defecto) y **clásico** (vidrio oscuro). Se cambia con el enlace del pie y se recuerda en el navegador (`localStorage`, clave `tema`). El fondo retro se dibuja por código en `src/retro.js` (sin imágenes), con arte original; los estilos están en `src/retro.css` y todos van bajo `html.retro`.

## Pueblo (`index.html`, página de inicio)

El fondo es un canvas fijo (`src/pueblo/granja/`): una granja y un pueblo armados por código con estaciones del año, ciclo de día y noche, lluvia, tormenta y nieve, vecinos, animales y un modo jugar para caminar por el pueblo y entrar a mi casa. En el modo jugar, + y - acercan y alejan la vista (nunca más lejos que la vista inicial). En el fondo animado, Darlan pasea por la granja y el pueblo; al caer la noche vuelve corriendo a su casa, la vista pasa al interior (recorre la sala, la cocina, el estudio y su cuarto, con el perro y el gato) y a la mañana sale y retoma su recorrido. El reloj del pueblo y las cintas bajo el libro de «Mi equipo» cambian estación, hora y clima (`src/pueblo/reloj.js`). ORI, la mascota (`src/pueblo/mascota.js` y `yo-dibujo.js`), está dibujada por código: sigue el cursor con la mirada, reacciona a caricias, se puede lanzar como una bola y saca fotos. La música de fondo es original y se toca en el navegador con Web Audio (`src/pueblo/musica.js`). ORI también tiene voz al estilo de los RPG retro: un pitido por letra mientras escribe, con tono según el ánimo (`src/pueblo/voz.js`). El clima también suena: lluvia, tormenta con truenos que llegan tras cada rayo y viento cuando nieva (`src/pueblo/ambiente.js`, sintetizado con Web Audio). Los vecinos conversan en grupos por turnos, se saludan al cruzarse y de noche o con lluvia fuerte se recogen en sus casas; los animales duermen de noche. El pueblo suena (`src/pueblo/fauna.js`): animales, pájaros, gallo al amanecer, murmullo de las conversaciones y, de noche, grillos, búho y ranas; cada sonido sale de su lugar en el mapa (más fuerte cerca de la cámara) y depende de la hora y del clima. El panel «Sonido» (popover nativo) tiene un volumen para la música, la voz de ORI y el clima con los animales (`src/pueblo/voz.js`, se recuerdan en el navegador). El botón del ojo junto al reloj despeja la pantalla para mirar el fondo: solo quedan el nombre, el reloj y ORI (`src/pueblo/pantalla.js`; se vuelve con el mismo botón, Esc o el reloj).

ORI interactúa con las ventanas de la página (`.marco` y `.cinta`): siempre que cae sobre una se sienta en el borde (de perfil, con las rodillas arriba) y va montado al hacer scroll; si cae justo al lado de una esquina se agarra de ella con una mano (la del lado de la ventana) y luego trepa y se sienta, o se suelta (y se estrella); sentado se puede volver a agarrar; si la ventana sale de la pantalla, se cae. Comenta cada situación con el título de la ventana. El globo de texto se acomoda solo: sale hacia el lado donde hay espacio y nunca se sale de la pantalla.

El código del pueblo se desarrolla en una carpeta local y se copia aquí con un script que pasa las rutas a las de producción y **solo copia del pack las imágenes que la página usa**.

Créditos: arte **Tiny Farm RPG Asset Pack** de **Maeve Devs** (pack comprado; solo las piezas usadas, en `public/pueblo/farm/`). Su licencia **no permite redistribuir ni revender** esas imágenes, ni modificadas: no las reutilices fuera de este sitio. Interfaz **tiny RPG Mana Soul GUI** (tiopalada, CC0), logos de **Devicon** (MIT) y fuente **Pixelify Sans** (OFL).

## Nivel (`nivel.html`)

Versión interactiva del portafolio como un nivel de plataformas de 16 bits: el scroll avanza al personaje por un mundo con paralaje (el cielo pasa de día a noche), hay anillos que girar y recoger, enemigos que se aplastan saltando (espacio, ↑ o toque) y las secciones aparecen como estaciones del recorrido. El personaje y todos los sprites son **provisionales y originales** (dibujados por código en `src/nivel.js`). Pensado para cambiarlos por arte propio.

## Fondo animado (`fondo.html`)

Versión del portafolio sobre un fondo de 16 bits que **corre solo**, como un video: el personaje avanza por un mundo infinito con paralaje (el cielo pasa de día a noche), salta, recoge anillos y aplasta enemigos sin que nadie lo toque. El scroll de la página **no afecta al fondo**: solo muestra el contenido encima. Botón «Pausar fondo» y respeto de «reducir movimiento».

- Motor: `src/fondo.js` (no depende del arte). Arte original, dibujado por código: `src/arte-original.js`.
- El terreno se arma encadenando bloques de 256×256 con alturas compatibles y se genera sin fin.
