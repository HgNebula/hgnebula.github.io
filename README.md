# Portafolio de Darlan Garcés

Mi portafolio es un pueblo en pixel art que vive solo: **https://hgnebula.github.io**

Mi personaje pasea por la granja, el día pasa a noche, llueve, nieva y los vecinos conversan entre ellos. ORI, mi avatar vuelto mascota, te sigue con la mirada y comenta lo que pasa en la página. Si quieres, puedes caminar por el pueblo y entrar a mi casa. Encima del pueblo están mis servicios, proyectos y datos de contacto.

## Arrancar

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # genera dist/ (sitio estático)
```

Las imágenes del pack de la granja no están en este repositorio (su licencia no permite redistribuirlas), así que en local el pueblo necesita esa carpeta aparte.

## Stack

JavaScript con Vite, Canvas 2D para el pueblo, Web Audio para la música y los sonidos (se sintetizan en el navegador) y Three.js solo para el libro de «Mi equipo».

## Publicación

Cada push a `main` ejecuta `.github/workflows/pages.yml`, que compila con Vite y publica `dist` en GitHub Pages.

- `index.html`: el portafolio (el pueblo).
- `revisar.html`: moderación de los vecinos que crean los visitantes (necesita clave).

## Demos en vivo

Los proyectos pueden tener un botón «Probar demo» con una versión ligera que corre entera en el navegador: el frontend real más un servidor de demo con SQLite en WebAssembly. Se publican en este mismo sitio, bajo `public/demos/`.

- **SaiphField**: en [`/demos/saiphfield/`](https://hgnebula.github.io/demos/saiphfield/index.html). La API está simulada en TypeScript con SQLite en WebAssembly. Para regenerarla: `npm run demo:saiphfield`.
- **MintakaRQ**: en [`/demos/mintakarq/`](https://hgnebula.github.io/demos/mintakarq/index.html). Es la API PHP real del proyecto, ejecutada con PHP 8.3 compilado a WebAssembly (php-wasm). Para regenerarla: `npm run demo:mintakarq`.

Conceptos, plan y cómo se implementó: [`docs/DEMOS-EN-VIVO.md`](docs/DEMOS-EN-VIVO.md).

## Cómo está hecho

El fondo es un canvas fijo (`src/pueblo/granja/`): una granja y un pueblo armados por código con estaciones del año, ciclo de día y noche, lluvia, tormenta y nieve, vecinos, animales y un modo jugar para caminar por el pueblo y entrar a mi casa. En el modo jugar, + y - acercan y alejan la vista (nunca más lejos que la vista inicial). En el fondo animado, Darlan pasea por la granja y el pueblo; al caer la noche vuelve corriendo a su casa, la vista pasa al interior (recorre la sala, la cocina, el estudio y su cuarto, con el perro y el gato) y a la mañana sale y retoma su recorrido. El reloj del pueblo y las cintas bajo el libro de «Mi equipo» cambian estación, hora y clima (`src/pueblo/reloj.js`). ORI, la mascota (`src/pueblo/mascota.js` y `yo-dibujo.js`), está dibujada por código: sigue el cursor con la mirada, reacciona a caricias, se puede lanzar como una bola y saca fotos. La música de fondo es original y se toca en el navegador con Web Audio (`src/pueblo/musica.js`). ORI también tiene voz al estilo de los RPG retro: un pitido por letra mientras escribe, con tono según el ánimo (`src/pueblo/voz.js`). El clima también suena: lluvia, tormenta con truenos que llegan tras cada rayo y viento cuando nieva (`src/pueblo/ambiente.js`, sintetizado con Web Audio). Los vecinos conversan en grupos por turnos, se saludan al cruzarse y de noche o con lluvia fuerte se recogen en sus casas; los animales duermen de noche. El pueblo suena (`src/pueblo/fauna.js`): animales, pájaros, gallo al amanecer, murmullo de las conversaciones y, de noche, grillos, búho y ranas; cada sonido sale de su lugar en el mapa (más fuerte cerca de la cámara) y depende de la hora y del clima. El panel «Sonido» (popover nativo) tiene un volumen para la música, la voz de ORI y el clima con los animales (`src/pueblo/voz.js`, se recuerdan en el navegador). El botón del ojo junto al reloj despeja la pantalla para mirar el fondo: solo quedan el nombre, el reloj y ORI (`src/pueblo/pantalla.js`; se vuelve con el mismo botón, Esc o el reloj).

ORI interactúa con las ventanas de la página (`.marco` y `.cinta`): siempre que cae sobre una se sienta en el borde (de perfil, con las rodillas arriba) y va montado al hacer scroll; si cae justo al lado de una esquina se agarra de ella con una mano (la del lado de la ventana) y luego trepa y se sienta, o se suelta (y se estrella); sentado se puede volver a agarrar; si la ventana sale de la pantalla, se cae. Comenta cada situación con el título de la ventana. El globo de texto se acomoda solo: sale hacia el lado donde hay espacio y nunca se sale de la pantalla.

El código del pueblo se desarrolla en una carpeta local y se copia aquí con un script que pasa las rutas a las de producción y **solo copia del pack las imágenes que la página usa**.

Créditos: arte **Tiny Farm RPG Asset Pack** de **Maeve Devs** (pack comprado; solo las piezas usadas, en `public/pueblo/farm/`). Su licencia **no permite redistribuir ni revender** esas imágenes, ni modificadas: no las reutilices fuera de este sitio. Interfaz **tiny RPG Mana Soul GUI** (tiopalada, CC0), logos de **Devicon** (MIT) y fuente **Pixelify Sans** (OFL).
