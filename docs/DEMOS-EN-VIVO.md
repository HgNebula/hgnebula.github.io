# Demos en vivo de los proyectos (sin servidores aparte)

Objetivo: que cada proyecto del portafolio tenga un botón **«Probar demo»** que abra una versión ligera y funcional del sistema, publicada **en el mismo sitio** (GitHub Pages), sin pagar ni mantener servidores en Railway, Render o similares.

Este documento explica la idea, los conceptos (WebAssembly, SQLite en el navegador, carga bajo demanda, Lua) y el plan concreto empezando por **Mercaderismo**.

> **Estado (dic-2026):** hay cuatro demos hechas.
> - **Mercaderismo**, en `/demos/mercaderismo/`: API simulada en TypeScript con SQLite en WebAssembly. Ver la [sección 3.5](#35-lo-que-se-implementó-mercaderismo).
> - **MintakaRQ**, en `/demos/mintakarq/`: la API **PHP real** corriendo en el navegador con php-wasm. Ver la [sección 3.6](#36-mintakarq-la-api-php-real-dentro-del-navegador-php-wasm).
> - **ChineseWithOri**, en `/demos/chinesewithori/`: la app Android compilada a WebAssembly. Ver la sección 3.7.
> - **RigelTrace**, en `/demos/rigeltrace/`: el panel PHP multipágina con php-wasm dentro de un iframe, más un teléfono de prueba. Ver la sección 3.8.
>
> Las secciones 3.1 a 3.4 quedan como el plan original. Para practicar estos conceptos desde cero: la guía en `ProyectoMint/guia-webassembly/`.

---

## 1. La idea en una frase

> La demo usa **el frontend real** del proyecto, pero en lugar de hablar con la API por la red, cada petición `/api/...` la responde **un "servidor de mentira" que corre dentro del navegador**, con una base de datos SQLite real compilada a **WebAssembly**.

```
 Normal:   Angular ──HTTP──▶ ASP.NET Core ──▶ SQL Server        (necesita un servidor encendido)

 Demo:     Angular ──HTTP──▶ interceptor de demo ──▶ SQLite (WASM)   (todo pasa dentro de la pestaña)
                              └─ misma lógica del servidor, escrita en TypeScript
```

Para el visitante es la aplicación de verdad: las mismas pantallas, flujos y validaciones. No hay arranque en frío, no cuesta nada y no se cae. Lo que cambia es que los datos viven en su navegador y se pueden reiniciar.

### ¿Por qué no hospedar cada proyecto aparte?

| Opción | Problema para un portafolio |
|---|---|
| Railway | Ya no tiene plan gratis permanente |
| Render (gratis) | El servidor "se duerme": la primera visita tarda 30–60 s y un reclutador no espera |
| Fly.io, Azure, VPS | Hay que mantener base de datos, secretos, certificados y que esté encendido |
| **Demo en el navegador** | Gratis, instantánea, sin mantenimiento. Solo no muestra el backend corriendo (eso lo muestra el repositorio) |

Hospedar aparte solo vale la pena para algo que dependa de verdad del servidor (tiempo real con varios usuarios, integraciones externas, etc.).

---

## 2. Conceptos (para aprender)

### 2.1 WebAssembly (WASM)

- Es un **formato binario** que todos los navegadores modernos ejecutan casi a velocidad nativa, al lado de JavaScript.
- No se escribe a mano: se **compila** desde otros lenguajes (C, C++, Rust, Go, C#, PHP, Lua…).
- Por eso permite **llevar al navegador programas que no son de la web**: una base de datos (SQLite), un intérprete de PHP, el runtime de .NET, un motor de juegos, un editor de imágenes.
- Corre en el mismo "sandbox" que JavaScript: no tiene acceso al disco ni a la red más allá de lo que el navegador permite.
- Se carga como un archivo `.wasm` que JavaScript descarga e instancia:

```js
// lo que hacen por dentro librerías como sql.js
const { instance } = await WebAssembly.instantiateStreaming(fetch('sql-wasm.wasm'), imports)
instance.exports.alguna_funcion()
```

En la práctica casi nunca se usa la API cruda: se usa la librería que ya empaqueta el `.wasm` (por ejemplo `sql.js` para SQLite).

### 2.2 Módulos cargados bajo demanda (lo que recomendó el experto)

La recomendación de "usar WebAssembly para traer cosas externas como módulos y no hacer pesado el sistema" se apoya en dos ideas:

1. **Import dinámico**: `await import('./modulo.js')` descarga ese código **solo cuando se necesita**, no al abrir la página. Angular ya lo hace en Mercaderismo con `loadComponent` en las rutas.
2. **WASM como módulo pesado aparte**: lo costoso (una base de datos, un motor) se mantiene en su propio archivo `.wasm`, fuera del paquete principal, y se pide solo en el momento de usarlo.

Aplicado al portafolio: el pueblo **no descarga nada** de las demos. El `.wasm` de SQLite (~1 MB, ~400 KB comprimido) y la app de la demo se bajan **solo al pulsar «Probar demo»**.

### 2.3 SQLite en el navegador

- SQLite es una base de datos SQL completa en un solo archivo, escrita en C. Compilada a WASM corre dentro de la página.
- Librerías: **`sql.js`** (la más simple, base en memoria) o el **build oficial `@sqlite.org/sqlite-wasm`** (puede guardar en OPFS, el sistema de archivos privado del navegador).
- Permite reutilizar el **esquema y las reglas** de la base real (`UNIQUE`, `CHECK`, `FOREIGN KEY`) y hacer consultas SQL de verdad. Así la demo se comporta como el sistema real (por ejemplo, "un local, una visita por día" lo sigue garantizando un `UNIQUE`).
- Para que los datos sobrevivan a recargar la página: se exporta la base (`db.export()` → bytes) y se guarda en IndexedDB; un botón **«Restablecer demo»** la borra y vuelve a sembrar los datos de ejemplo.

Diferencias a traducir de SQL Server a SQLite: `IDENTITY(1,1)` → `INTEGER PRIMARY KEY AUTOINCREMENT`, `NVARCHAR` → `TEXT`, `BIT` → `INTEGER`, `DATETIME2` → `TEXT` ISO-8601, sin procedimientos almacenados (esa lógica pasa al TypeScript del servidor de demo).

### 2.4 Otras opciones con WASM (para más adelante)

| Tecnología | Qué permite | Costo |
|---|---|---|
| **php-wasm** (lo que usa WordPress Playground) | Ejecutar **el backend PHP tal cual** en el navegador, con SQLite. Candidato para la demo de MintakaRQ | 5–10 MB; hay que adaptar la conexión a la base |
| **Blazor WebAssembly** | Ejecutar **C#/.NET** en el navegador (lógica real del dominio) | Varios MB; implica rehacer el frontend en Blazor |
| **Pyodide** | Python en el navegador | Pesado; no aplica a estos proyectos |

### 2.5 ¿Y "LUAN"? → Lua / Luau

- Seguramente se refería a **Lua** (o **Luau**, la variante de Roblox).
- Lua es un lenguaje de *scripting* muy liviano, diseñado para **incrustarse dentro de otro programa**. Es típico en videojuegos: el motor va en C/C++ y la lógica (misiones, diálogos, comportamiento de personajes) se escribe en Lua, que se cambia sin recompilar el motor.
- Tiene versiones para el navegador compiladas a WASM (por ejemplo `wasmoon`).
- En el portafolio podría servir para escribir rutinas o diálogos de los vecinos del pueblo como scripts. Hoy no hace falta: JavaScript ya cumple ese papel. Es más un tema para aprender que una necesidad.

---

## 3. Plan para Mercaderismo (primer proyecto con demo)

Repositorio: `ProyectoMint\mercaderismo-dotnet` (público, propio). Frontend en `web/` (Angular 22).

### 3.1 Lo que encontré al revisarlo

- **16 llamadas a la API**, casi todas centralizadas en `web/src/app/core/api.ts`. El resto está en `sesion.ts` (logins), `local/cola.ts` (envío de marcaciones con foto), `local/plan-local.ts` (plan de hoy) y `actualizacion.ts` (versión, con `fetch`).

| Área | Endpoints |
|---|---|
| Autenticación | `POST /api/auth/login`, `POST /api/mobile/auth/login` |
| Versión | `GET /api/version` (usa `fetch`, no HttpClient) |
| Locales | `GET /api/locales`, `POST /api/locales` |
| Planes | `GET /api/planes-semanales/mercaderistas`, `GET/POST /api/planes-semanales`, `POST /api/planes-semanales/rango`, `PUT/DELETE /api/planes-semanales/{id}` |
| Revisión | `GET /api/marcaciones/por-revisar`, `GET /api/marcaciones/{id}/foto`, `PUT /api/marcaciones/{id}/revisar` |
| App móvil | `GET /api/mobile/plan-semanal/hoy`, `POST /api/mobile/marcaciones` (multipart con foto) |

- La lógica del servidor que hay que imitar es poca: unas **580 líneas de C#** en `Application/Servicios` y `Domain/Servicios` (Haversine con margen de 200 m, rango de fechas, idempotencia por `clienteId`, reglas de revisión) y **4 scripts SQL** (~300 líneas).
- Ya existe un **interceptor HTTP** (`interceptor-auth.ts`): el de demo se registra al lado, con el mismo mecanismo.
- Lo externo ya funciona desde el navegador: rutas por calles con OSRM (`router.project-osrm.org`) y mapas de MapLibre. El mapa ya tiene un **modo `?simular`** que recorre la ruta solo: sirve para la demo.

### 3.2 Cómo se arma

1. **Configuración `demo` en `angular.json`**
   - `baseHref: /demos/mercaderismo/` (va en una subcarpeta del portafolio).
   - Reemplaza un archivo `entorno.ts` por `entorno.demo.ts` con `demo: true`.
   - **Sin service worker** en la demo: su envío en segundo plano apuntaría a una API que no existe.

2. **`core/demo/` (solo entra en el build de demo)**
   - `interceptor-demo.ts`: si la URL empieza con `/api`, no sale a la red. Llama al servidor de demo y devuelve un `HttpResponse` (o un `HttpErrorResponse` con `{ exito: false, mensaje }`, igual que la API real, para que `mensajeDe()` funcione).
   - `servidor-demo.ts`: un "router" de rutas → funciones, con la lógica de los servicios C# portada a TypeScript.
   - `base-demo.ts`: carga `sql.js` **con import dinámico** (solo al primer uso), crea el esquema traducido de `001…004.sql`, siembra los datos de ejemplo y guarda la base en IndexedDB tras cada escritura.
   - Fotos: se guardan como `Blob` en IndexedDB y `GET …/foto` las devuelve tal cual.
   - Login: usuarios de demostración (`analista` y `merca_test`) con un token falso. La seguridad real (JWT, BCrypt) se explica en el repositorio, no se simula.
   - `/api/version`: en la demo se responde "al día" (o se salta la verificación).

3. **Ayudas para el visitante**
   - Botones "Entrar como analista" / "Entrar como mercaderista" en el login de la demo.
   - Barra fija: "Demo con datos simulados en tu navegador · Restablecer".
   - **Ubicación simulada**: un reclutador no está junto a un local, así que la marcación quedaría siempre "lejos". La demo ofrece "Simular que estoy en el local" (y si marca con su ubicación real, se ve el flujo de **revisión** en el panel del analista: también es parte del sistema).
   - La app del mercaderista se muestra dentro de un **marco de teléfono** en pantallas grandes.

4. **Publicación**
   - `ng build --configuration demo` en `mercaderismo-dotnet/web`.
   - Copiar `dist/` a `hgnebula.github.io/public/demos/mercaderismo/` (un script, igual que el del pueblo). GitHub Pages lo publica con el despliegue de siempre.
   - En la ficha del proyecto (`index.html`, sección `#proyectos`) y en el libro del modo jugar: botón **«Probar demo»** que abre la demo en una pestaña nueva o en un iframe.

### 3.3 Estimación

| Parte | Esfuerzo |
|---|---|
| Configuración `demo`, interceptor y router | ½ día |
| Esquema SQLite + datos de ejemplo + persistencia | ½ día |
| Portar la lógica (planes, rango, marcaciones, revisión) | 1 día |
| Ubicación simulada, barra de demo, marco de teléfono, botón en el portafolio | ½ día |
| **Total** | **~2,5 días** |

Peso: la app compilada (unos cientos de KB) + `sql-wasm.wasm` (~400 KB comprimido). Nada de eso se descarga hasta abrir la demo.

### 3.4 Riesgos y decisiones

- **Mantener dos lógicas** (C# real y TypeScript de demo): se acepta porque la de demo es corta. Las reglas importantes conviene cubrirlas con las mismas pruebas de casos que ya tiene el proyecto.
- **No es el backend real**: se aclara en la barra de la demo y en la ficha ("La versión completa usa ASP.NET Core + SQL Server; ver repositorio").
- **Privacidad**: los datos de ejemplo son inventados y no salen del navegador del visitante.

### 3.5 Lo que se implementó (Mercaderismo)

**Idea central:** la app Angular es la misma. Solo cambia *quién responde* a las llamadas `/api`: un interceptor las contesta con un «servidor» escrito en TypeScript que usa SQLite compilado a WebAssembly (sql.js).

**Archivos nuevos en `mercaderismo-dotnet/web/src/app/core/demo/`**

| Archivo | Qué hace |
|---|---|
| `base-demo.ts` | Esquema SQLite traducido del de SQL Server: columna calculada `RequiereRevision` e índice único parcial para `clienteId`. Datos de ejemplo: 5 usuarios, 8 locales de Guayaquil, planes de −7 a +14 días y 3 marcaciones por revisar. También guarda la base en IndexedDB y tiene `borrarDemo()` |
| `servidor-demo.ts` | Tabla `RUTAS` con los 16 endpoints y la lógica portada de C#: Haversine con margen de 200 m, rango de fechas de hasta 366 días con vista previa, idempotencia, reloj sospechoso (más de 5 min adelantado o más de 72 h atrás), revisión OK/SOSPECHOSA. Responde los mismos errores 400/401/403/404/409 con `{exito:false, mensaje}` |
| `interceptor-demo.ts` | Atrapa `/api/*`, carga `servidor-demo` con `import()` dinámico, agrega 120–300 ms de «latencia» y la cabecera `date`, y devuelve `HttpResponse` o `HttpErrorResponse` |
| `fotos-demo.ts` | Dibuja en un canvas una «foto» de fachada con marca de agua para el botón *Usar foto de ejemplo* |
| `barra-demo.ts` | Etiqueta fija **DEMO** (arriba a la derecha). Al abrirla explica la demo, muestra los usuarios y tiene los botones *Restablecer demo* y *Ver código* |

**Cómo se mantiene fuera del build normal: reemplazo de archivos**

- `src/entorno.ts` exporta `DEMO=false` y listas vacías. En la configuración `demo` de `angular.json`, `fileReplacements` lo cambia por `src/entorno.demo.ts`, que exporta `DEMO=true`, el interceptor y la barra.
- El build normal **no contiene nada** del código de demo. Está comprobado: buscar `sql.js` o `servidor-demo` en `dist/` no da resultados.
- La configuración `demo` además:
  - Usa `baseHref` `/demos/mercaderismo/`.
  - Copia `sql-wasm-browser.wasm` a `sqljs/`.
  - Desactiva el service worker, la verificación de versión y la oferta de instalar la PWA.
  - Usa rutas con hash (`withHashLocation`), porque GitHub Pages no sabe reescribir rutas como `/demos/mercaderismo/panel`.

**Ayudas para el visitante**

- En el login hay botones rápidos: *Analista (panel)* y *Mercaderista (app)*.

  | Usuario | Contraseña |
  |---|---|
  | `analista` | `analista1234` |
  | `merca_test` | `test1234` |
  | `admin` | `admin1234` |

- El GPS es simulado:
  - La demo coloca al usuario junto al local.
  - En *Marcar* aparecen los botones **En el local** y **A 450 m**. El segundo sirve para ver el flujo de justificación y revisión.
- **Restablecer demo** borra IndexedDB y la sesión, y vuelve al inicio.
- Los datos se regeneran solos si cambia el día o la versión del esquema, para que los planes «de hoy» siempre existan.

**Peso**

- La carga inicial transfiere unos 95 KB comprimidos.
- El chunk de sql.js pesa unos 17 KB y el `.wasm` unos 300 KB comprimidos. Ambos se descargan recién con la primera llamada a la API.

**Actualizar la demo después de cambiar Mercaderismo**

```bash
# desde hgnebula.github.io (usa ../mercaderismo-dotnet/web o la ruta de MERCADERISMO_WEB)
npm run demo:mercaderismo
```

- El script `scripts/demo-mercaderismo.mjs` corre `ng build --configuration demo` y copia `dist/demo/browser` a `public/demos/mercaderismo/`. Después de eso basta hacer commit y el despliegue de siempre.
- Para probar solo la demo dentro de Angular: `npx ng serve --configuration demo`.

**Integración con el portafolio**

- La ficha del proyecto en `index.html` tiene el botón **Probar demo en vivo**, que apunta a `/demos/mercaderismo/index.html`.
- En `vite.config.ts`, el plugin `demosEnDesarrollo` reescribe `/demos/<x>/` a `/demos/<x>/index.html`. Así una recarga en `npm run dev` se comporta igual que en GitHub Pages.

**Lecciones aprendidas**

- MapLibre carga su *worker* con una URL. Bajo una subcarpeta esa URL tiene que ser relativa (`new URL('maplibre/…', document.baseURI)`).
- `allowedCommonJsDependencies: ['sql.js']` quita el aviso de CommonJS. Hay que usar el build `sql-wasm-browser` porque no depende de `fs` ni de `path`.
- Las reglas del servidor real están duplicadas en TypeScript. Si cambian en C#, hay que cambiarlas también en `servidor-demo.ts`.

### 3.6 MintakaRQ: la API PHP real dentro del navegador (php-wasm)

MintakaRQ tiene unos 80 endpoints. Reescribirlos en TypeScript, como en Mercaderismo, habría duplicado unas 4 500 líneas de lógica. Por eso aquí se usó la idea del experto: **compilar el intérprete de PHP a WebAssembly y ejecutar el código PHP del proyecto sin tocarlo**.

**La herramienta: php-wasm**

- [php-wasm](https://github.com/WordPress/wordpress-playground) es el intérprete oficial de PHP (escrito en C) compilado a WebAssembly con Emscripten.
- Es lo que usa **WordPress Playground** para correr WordPress entero en el navegador.
- Trae un sistema de archivos virtual en memoria y SQLite incluido.
- Se usa desde JavaScript:

```ts
const php = new PHP(await loadWebRuntime('8.3'))                // descarga y arranca PHP (.wasm)
php.writeFile('/app/api/index.php', codigo)                       // copia los .php al disco virtual
const r = await handler.request({ method: 'GET', url: '/api/index.php?_r=/api/rqs' })
r.httpStatusCode; r.bytes                                          // la respuesta HTTP, igual que con Apache
```

**El único problema: MySQL no existe en el navegador**

La API estaba escrita para MySQL. Se agregó un modo `DB_DRIVER=sqlite`, sin cambiar las consultas del resto del código.

- `php/api/src/DialectoSqlite.php` traduce al vuelo lo propio de MySQL:
  - `NOW(6) - INTERVAL 5 MINUTE`
  - `INSERT IGNORE`
  - `ON DUPLICATE KEY UPDATE`
  - `FOR UPDATE`
  - `LIKE … ESCAPE '\\'`
  - Consultas a `information_schema`
- Lo que SQLite no tiene (`NOW`, `TIMESTAMPDIFF`, `DATEDIFF`, `GET_LOCK`) se registra como funciones de SQLite escritas en PHP (`sqliteCreateFunction`).
- También traduce los códigos de error que la API reconoce: 1062 duplicado, 1451 clave foránea y 1146 tabla inexistente.
- `Db.php` solo decide qué conexión abrir y pasa cada consulta por el traductor.
- `php/demo/esquema-sqlite.sql` es el esquema final de las 13 migraciones escrito para SQLite. `ON UPDATE CURRENT_TIMESTAMP` se reproduce con triggers.

**Cómo se comprobó**

- Se corrió la suite del proyecto (`php/tests/escenario.php`, **529 comprobaciones**) contra esta combinación: PHP 8.3 en WebAssembly más SQLite, servido desde Node con `@php-wasm/node`.
- Resultado: **529/529**.
- Se usa PHP 8.1 o superior porque, en 8.0, SQLite devuelve los números como texto y el código compara con `=== 1`.

**Las piezas en el navegador** (en `mintaka-rq-portafolio/frontend/src/demo/`)

```
app React ──fetch / <img>──▶ sw-demo.js (service worker) ──▶ pestaña ──MessagePort──▶ php-worker.ts
                                                                                      PHP 8.3 (.wasm)
                                                                                      + API PHP real
                                                                                      + SQLite en /datos
                                                                                          │
                                                                              IndexedDB ◀─┘ (se guarda tras cada cambio)
```

| Archivo | Qué hace |
|---|---|
| `php-worker.ts` | Web Worker. Arranca PHP 8.3 y copia los `.php` de `php/api` (con `import.meta.glob`, nunca `config.local.php`). Escribe una configuración de demo (SQLite, login de desarrollo). Atiende las peticiones de a una y guarda `/datos` (base + adjuntos) en IndexedDB |
| `sw-demo.js` | Service worker. Atrapa todo lo que va a `…/api/`: las llamadas `fetch` y también las imágenes `<img>`, que un interceptor normal no ve. Lo pasa a la pestaña y devuelve la respuesta |
| `arranque.ts` | Pantalla de carga, registro del service worker, puente hacia el worker y etiqueta DEMO con «Restablecer» |
| `sembrar.ts` | Datos de ejemplo creados **con la propia API** (usuarios, 12 RQs en todos los estados, fases, checklist, comentarios, soportes, documentos). Así el historial, las notificaciones y los indicadores salen coherentes |
| `vacio.ts` + `vite.config.ts` | php-wasm trae 8 versiones de PHP con 2 variantes cada una. Con alias de Vite queda solo **PHP 8.3 asyncify**: un `.wasm` de 18 MB (unos 7 MB comprimido) en vez de cientos de MB |

- El build normal de MintakaRQ no cambia. La demo es el modo `demo` de Vite (`npm run build:demo`, archivo `.env.demo`), y `main.tsx` solo importa la demo si `VITE_DEMO=1`.
- `.env.demo` no está en el repositorio (el `.gitignore` excluye `.env.*`). Al clonar MintakaDemo hay que crearlo en `frontend/` con dos líneas: `VITE_DEMO=1` y `VITE_MODO_PHP=1` (la demo llama a la API por `api/index.php?_r=…`). Sin él, el build sale sin PHP ni ORI.
- En el build normal no hay `.wasm` ni código de demo. Está comprobado.

**Peso y tiempos**

- La primera visita descarga unos 7 MB comprimidos, que el navegador guarda en caché.
- Arranque y siembra: unos 2 s en local. Una visita repetida tarda menos de 1 s, porque los datos vienen de IndexedDB.
- Para cambiar el esquema o los datos de ejemplo, sube `VERSION_DATOS` en `php-worker.ts`.

**Actualizar la demo**

```bash
# desde hgnebula.github.io (usa ../mintaka-rq-portafolio/frontend o MINTAKA_FRONTEND)
npm run demo:mintakarq
```

**Lecciones aprendidas**

- Un service worker solo controla la página **después** de activarse. Tras una recarga forzada (Ctrl+F5) la pestaña nace sin controlar. Por eso el arranque espera `controllerchange` y le pide al service worker `clients.claim()`.
- Las respuestas 204 no pueden llevar cuerpo: `new Response(null, { status: 204 })`.
- php-wasm detecta JSPI (una función nueva de WebAssembly) para elegir variante. Al dejar solo asyncify, también hay que forzar esa detección a `false`.
- Las pruebas que borraban archivos temporales desde el PHP nativo no veían el `/tmp` en memoria de php-wasm. Se resolvió montando la carpeta temporal real, solo en el arnés de prueba.

---

### 3.7 ChineseWithOri: la app Android real compilada a WebAssembly (Compose Multiplatform)

ChineseWithOri es una app Android nativa (Kotlin + Jetpack Compose). Un navegador no puede ejecutar Android, pero **Compose Multiplatform** compila el mismo código de interfaz a **Kotlin/Wasm**: Skia (el motor de dibujo de Compose) también corre en WebAssembly y pinta la app en un `<canvas>`.

**Cómo se armó, sin tocar el build de Android**

- `ChineseWithOri/web/` es un build de Gradle aparte (Kotlin 2.4, Compose Multiplatform 1.13). Su fuente es la **misma carpeta** `app/src/main/java`, menos los archivos exclusivos de Android.
- Todo lo que depende de Android quedó aislado en `app/.../plataforma/`. Cada archivo tiene su gemelo web en `web/src/wasmJsMain/kotlin/plataforma/`, con los mismos nombres:

  | En el teléfono | En la web |
  |---|---|
  | SharedPreferences y un archivo JSON | `localStorage` (prefijo `cwo.`) |
  | TextToSpeech | Web Speech API (voz `zh-CN` del navegador) |
  | AudioTrack (pitidos de ORI) | Web Audio |
  | `res/drawable` y `res/font` | recursos de Compose (`composeResources/`) |
  | selector de archivos, Toast, AlarmManager | descarga o apertura de archivos, aviso en la página; sin recordatorio |
  | BackHandler, keepScreenOn | sin efecto |

- La interfaz completa vive en `App.kt`, que es común. `MainActivity` (Android) y `Main.kt` (web) solo preparan lo suyo y la llaman.
- Lo que Kotlin/Wasm no trae se reescribió en código común y sirve igual en las dos plataformas:
  - `java.time.LocalDate` pasó a la clase `Dia`;
  - `java.text.Normalizer` pasó a `sinTildes()`;
  - `\p{IsHan}` y `Character.UnicodeScript` pasaron a `esHan()`;
  - `Math.floorMod` pasó a `.mod()`.

  Las 37 pruebas de Android siguen pasando.
- **Letra china:** en el navegador Compose no ve las fuentes del sistema. Por eso `web/herramientas/fuente-china.mjs` recorta Noto Sans SC (OFL) a los caracteres que usan la app y el contenido de ejemplo (unos 400, 146 KB), y `Main.kt` la precarga como letra de respaldo con `FontFamily.Resolver.preload`.
- **Contenido:** siempre `contenido-ejemplo/`. El de los libros nunca entra a este build.

**Regenerarla:** `npm run demo:chinesewithori`. Compila con Gradle (necesita `JAVA_HOME`, sirve el JDK de Android Studio) y copia `web/build/dist/wasmJs/productionExecutable/` a `public/demos/chinesewithori/`, sin el `.map`.

**Peso:** unos 15 MB en disco y unos 6 MB comprimidos en la primera visita (Skia ocupa 3 MB y la app 1,5 MB).

### 3.8 RigelTrace: el panel PHP multipágina dentro del navegador (php-wasm + iframe)

RigelTrace es un panel PHP clásico, con páginas que se renderizan en el servidor (`resumen.php`, `errores_app.php`…), y un receptor (`api/insert_error_app.php`) al que la librería Android envía los errores. La demo usa el mismo motor que MintakaRQ (PHP 8.3 en WebAssembly con SQLite), con dos diferencias.

**1. El panel es multipágina: PHP vive en la página de afuera.** En MintakaRQ la app es una SPA y la pestaña nunca se recarga, así que el worker de PHP puede vivir en ella. Aquí cada clic carga otra página PHP, y una recarga mataría al worker y con él la sesión. Por eso:

```
index.html (no se recarga) ── Web Worker: PHP 8.3 + SQLite + el panel real
   ├── iframe: el panel ──navegación / formularios──▶ sw-demo.js ──▶ index.html ──▶ worker
   └── «teléfono de prueba» ──fetch api/insert_error_app.php──▶ sw-demo.js ──▶ index.html ──▶ worker
```

- El service worker atrapa todo lo que va a `…/web/` y `…/api/`: páginas, POST de formularios, CSS y JS. Se lo pasa a la página de afuera, nunca al iframe, que no tiene el puente.
- Las redirecciones de PHP (`header('Location: …')`) se devuelven con `Response.redirect()`, para que el iframe las siga.
- La sesión de PHP (login) funciona sin tocar el código. php-wasm guarda la cookie `rigeltrace_sid` en su propio almacén y la reenvía en cada petición.

**2. mysqli en vez de PDO: se reemplaza `DataSource.php`.** Todo el panel pasa por la clase `Phppot\DataSource` (select, insert, execute…). La demo la sustituye por `demo/php/DataSource.php`, que tiene la misma interfaz sobre PDO SQLite:

- traduce lo propio de MySQL: `SHOW COLUMNS … LIKE`, `SHOW TABLES LIKE`, `INSERT IGNORE`, `ON DUPLICATE KEY UPDATE … VALUES(x)` → `ON CONFLICT DO UPDATE SET x = excluded.x`, `GROUP_CONCAT(DISTINCT … SEPARATOR '||')`, `NOW() - INTERVAL n DAY`, `DATE_ADD`;
- registra en PHP lo que SQLite no tiene: `NOW`, `CURDATE`, `DATEDIFF` y `CONCAT`;
- lanza los errores como `\mysqli_sql_exception`, porque el código los atrapa así;
- un `auto_prepend_file` la carga antes de cada página, así `mysqli_report()` existe aunque php-wasm no traiga mysqli;
- `demo/php/esquema-sqlite.sql` es el esquema final (`sql/10` + 30 + 40 + 50 + 60) escrito para SQLite. Las fechas usan `datetime('now','localtime')` y PHP recibe la zona horaria del visitante, para que las dos horas coincidan.

**Confidencialidad.** RigelTrace se hizo para apps de clientes reales, y el código fuente, privado, los nombra en comentarios, ejemplos y valores por defecto.

- Al compilar, un plugin de Vite (`limpiar-nombres` en `demo/vite.config.js`) los cambia por nombres ficticios.
- `demo/revisar-nombres.mjs` revisa `dist/` y **hace fallar la compilación** si queda alguno.
- Los datos de ejemplo (`demo/src/catalogo.js`) son inventados: tres apps («ventas», «pedidos», «visitas»), 13 errores típicos de Android y unos 400 reportes en 30 días.
- El código de RigelTrace no tiene repositorio público.

**El teléfono de prueba** (`demo/src/telefono.js`) hace lo mismo que `Capturador.escribirReporte` de la librería:

- arma el reporte con los mismos campos y la misma huella (MD5 de la excepción más las 4 primeras líneas de la pila);
- consulta `api/config.php` (el interruptor remoto de Ajustes);
- envía el reporte por POST al receptor real.

**ORI, la guía** (`demo/src/ori-rigeltrace.js`, con ori-guia 1.2.0 copiada en `demo/src/ori/`):

- hace un recorrido de 19 pasos: entrar, el Resumen, provocar un error en el teléfono, verlo llegar a la API, abrirlo en el panel, el detalle y el seguimiento, la pila, los pasos previos, Issues, Ajustes y la guía;
- responde preguntas frecuentes, igual que en las otras demos.

ORI solo ve la página de afuera, no el iframe. Para señalar algo del panel se usa un **reflejo**:

- es un recuadro invisible (`.ori-reflejo`, `position: fixed`, sin eventos de puntero) en la página de afuera;
- en cada cuadro copia la posición del elemento dentro del iframe, recortada al área visible;
- si el elemento está fuera de vista, primero se centra dentro del iframe;
- cuando el iframe cambia de página, el reflejo desaparece.

Los pasos que esperan una acción dentro del panel usan `esperar.hasta()` en vez de `clic`, porque los clics del iframe no llegan a la página de afuera. En celular, los pasos cambian solos entre las pestañas «Panel web» y «Teléfono de prueba».

**Comprobado:**

- el recorrido de ORI completo (19 pasos, sin errores en consola), en escritorio y en celular;
- con `@php-wasm/node`, todas las páginas del panel sin avisos de PHP, más el login, el receptor, el duplicado del mismo minuto, el cambio de estado y Ajustes;
- en Edge sin ventana, de punta a punta en escritorio y en celular.

Arranca en unos 1,5 s. Al recargar, los datos vuelven desde IndexedDB y la sesión se pierde: con «Entrar como» se vuelve a entrar en un clic.

**Regenerarla:** `npm run demo:rigeltrace`. Compila `../RigelTrace/demo` (instala sus dependencias la primera vez) y copia `dist/` a `public/demos/rigeltrace/`.

**Peso:** unos 18 MB en disco y unos 7 MB comprimidos en la primera visita, casi todo PHP 8.3 (`.wasm`).

### 3.9 «Tipografía sencilla» también dentro de las demos

- En el portafolio, el botón «Tipografía sencilla» (menú ☰) guarda `portafolio:tipografia = sencilla` en `localStorage` y pone la clase `tipo-sencilla` en `<html>` (un script en el `<head>` la aplica antes de pintar).
- Las demos viven en el mismo dominio (`/demos/...`), así que leen la misma clave. ori-guia 1.2.0 la mira al montarse y con el evento `storage`, y cambia su variable `--ori-fuente` por la letra del sistema. Solo cambia la letra de ORI: cada app conserva la suya.
- Al actualizar ori-guia hay que copiarla (`node copiar.mjs`) a las tres demos que la usan (Mercaderismo, MintakaRQ y RigelTrace) y volver a compilarlas con `npm run demo:*`. ChineseWithOri tiene su propio ORI en Compose y usa las letras de la app.

## 4. Los demás proyectos

| Proyecto | Plan |
|---|---|
| **Mercaderismo** | ✅ Hecho (sección 3.5) |
| **MintakaRQ** (copia limpia `MintakaDemo`) | ✅ Hecho con **php-wasm**: la API PHP real corre en el navegador (sección 3.6) |
| **RigelTrace** | ✅ Hecho con **php-wasm** y un iframe: el panel PHP real con datos inventados y los nombres de clientes cambiados al compilar (sección 3.8). Sin repositorio público |
| **App de marcación** (trabajo) | **No se publica su código ni sus datos**, ni como demo. Opciones: capturas y video, o una **maqueta interactiva** con datos inventados y diseño propio, sin código de la empresa |

---

## 5. Recursos para aprender

- WebAssembly en MDN: https://developer.mozilla.org/es/docs/WebAssembly
- sql.js (SQLite en el navegador): https://sql.js.org
- SQLite oficial en WASM: https://sqlite.org/wasm
- Interceptores HTTP de Angular: https://angular.dev/guide/http/interceptors
- WordPress Playground (ejemplo real de PHP en WASM): https://wordpress.org/playground
- Blazor WebAssembly: https://learn.microsoft.com/aspnet/core/blazor
- Lua: https://www.lua.org · wasmoon (Lua en WASM): https://github.com/ceifa/wasmoon
