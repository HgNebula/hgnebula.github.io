import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
// El 3D (Three.js y ~21 MB de modelos) solo se descarga si se entra a la vista del cielo.
const Escena = lazy(() => import('./Escena'))
const AstrolabioMini = lazy(() => import('./AstrolabioMini'))
import datos from './data/estrellas.json'
import creditos from './data/creditos.json'
import type { Constelacion, Estrella } from './tipos'

const estrellas = datos.estrellas as unknown as Estrella[]
const constelacion = datos.constelaciones[0] as unknown as Constelacion

export default function App() {
  const [seleccion, setSeleccion] = useState<string | null>(() => {
    const id = window.location.hash.slice(1)
    return estrellas.some((e) => e.id === id && e.proyecto) ? id : null
  })
  const rot = useRef(new THREE.Quaternion())
  // En celulares y con "ahorro de datos" se empieza en la lista (liviana); el cielo 3D es opcional.
  const [lista, setLista] = useState(() => {
    const conexion = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    return window.innerWidth < 700 || conexion?.saveData === true
  })
  const [verCreditos, setVerCreditos] = useState(false)
  const [quieto, setQuieto] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  const actual = useMemo(() => estrellas.find((e) => e.id === seleccion) ?? null, [seleccion])
  const proyectos = estrellas.filter((e) => e.proyecto)

  useEffect(() => {
    const f = (ev: KeyboardEvent) => ev.key === 'Escape' && setSeleccion(null)
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  return (
    <div className="app">
      {!lista && (
        <Suspense fallback={<p className="pista">Cargando el cielo… (puede tardar unos segundos)</p>}>
          <Escena
            estrellas={estrellas}
            constelacion={constelacion}
            seleccion={seleccion}
            onSeleccion={setSeleccion}
            quieto={quieto}
            rot={rot}
          />
          <AstrolabioMini estrellas={estrellas} constelacion={constelacion} seleccion={seleccion} rot={rot} />
        </Suspense>
      )}

      <header className="marca">
        <h1>Stelario</h1>
        <p>Observatorio de proyectos · constelación de {constelacion.nombre}</p>
      </header>

      <nav className="controles">
        <a className="volver" href="./">← Inicio</a>
        <button onClick={() => setLista((v) => !v)}>{lista ? 'Ver cielo' : 'Ver como lista'}</button>
        <button onClick={() => setQuieto((v) => !v)} aria-pressed={quieto}>
          {quieto ? 'Activar movimiento' : 'Reducir movimiento'}
        </button>
        <button onClick={() => setVerCreditos((v) => !v)}>Créditos</button>
      </nav>

      {verCreditos && (
        <aside className="creditos">
          <h3>Créditos de modelos 3D</h3>
          <ul>
            {creditos.map((c) => (
              <li key={c.titulo}>
                <strong>{c.titulo}</strong> por {c.autor} en Sketchfab, licencia {c.licencia} (CC BY 4.0).
              </li>
            ))}
          </ul>
        </aside>
      )}

      {!lista && !actual && (
        <p className="pista">
          Pasa el cursor por las estrellas y haz clic en las brillantes para abrir un proyecto. Las tenues están libres.
        </p>
      )}

      {lista && (
        <main className="lista">
          {proyectos.map((e) => (
            <Ficha key={e.id} e={e} />
          ))}
        </main>
      )}

      {!lista && actual && (
        <aside className="panel" role="dialog" aria-label={actual.proyecto!.nombre}>
          <button className="cerrar" onClick={() => setSeleccion(null)} aria-label="Cerrar">
            ×
          </button>
          <Ficha e={actual} />
        </aside>
      )}
    </div>
  )
}

function Ficha({ e }: { e: Estrella }) {
  const p = e.proyecto!
  return (
    <article className="ficha" style={{ ['--color' as string]: e.color }}>
      <span className="astro">{e.id.toUpperCase()}</span>
      <h2>{p.nombre}</h2>
      <p className="estado">
        <i /> {p.estado[0].toUpperCase() + p.estado.slice(1)}
        {p.privada && <span className="privada">privada</span>}
      </p>
      {p.imagen && <img className="portada" src={p.imagen} alt={'Captura de ' + p.nombre} loading="lazy" />}
      <p>{p.resumen}</p>
      <ul className="tec">
        {p.tecnologia.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <div className="brillo" title={`Actividad ${Math.round(p.brillo * 100)}%`}>
        <span style={{ width: `${p.brillo * 100}%` }} />
      </div>
      {p.abrir && (
        <a className="abrir" href={p.abrir.url} target="_blank" rel="noreferrer">
          {p.abrir.texto} ↗
        </a>
      )}
      {!p.privada && p.enlaces.length > 0 && (
        <div className="enlaces">
          {p.enlaces.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
              {l.texto} ↗
            </a>
          ))}
        </div>
      )}
    </article>
  )
}
