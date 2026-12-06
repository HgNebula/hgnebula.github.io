// Lo que dicen los personajes con nombre en el cuadro de conversación.
// Cada línea: [quién, cara, texto]. Caras: normal, serio, timida, feliz, risa, sorpresa, molesta (ver personajes.js).
const L = (quien, cara, texto) => ({ quien, cara, texto })
const D = (cara, texto) => L('darlan', cara, texto), N = (cara, texto) => L('nathaly', cara, texto)

// al entrar a «Modo jugar»: Darlan da la bienvenida (y explica los controles)
export function bienvenida(tactil) {
  return [
    D('feliz', '¡Bienvenido/a a mi pueblo! Soy Darlan.'),
    D('normal', tactil ? 'Camina con las flechas de la pantalla y toca A para hablar o revisar cosas.' : 'Camina con las flechas o WASD, pulsa E para hablar o revisar cosas, y + o - para acercar o alejar la vista.'),
    D('normal', 'Mi casa es la de la granja: adentro están mis proyectos, lo que sé hacer y cómo contactarme.'),
    D('feliz', 'Ah, y pasa por la plaza. Nathaly siempre anda por ahí... y de noche está en su casa, con Kirara.'),
  ]
}

// conversaciones con Nathaly: van rotando cada vez que le hablas
const CONVERSACIONES = [
  [
    N('feliz', '¡Darlan! Te estaba esperando aquí en la plaza.'),
    D('normal', '¡Hola, Nathaly! Perdón, me quedé programando otra vez.'),
    N('risa', 'Jeje, ya me lo imaginaba. ¿Y qué estás haciendo ahora?'),
    D('feliz', 'Mi portafolio. Lo hice como un pueblito de videojuego.'),
    N('sorpresa', '¿Un pueblo entero? ¿Y yo salgo en él?'),
    D('feliz', '¡Claro que sí! Pienso poner a mis amigos por el pueblo.'),
    N('feliz', '¡Jeje! Entonces me quedo aquí cuidando la plaza.'),
  ],
  [
    N('normal', '¿Sabías que en el libro de «Mi equipo» se puede cambiar la estación?'),
    D('feliz', '¡Sí! Primavera, verano, otoño, invierno... y hasta tormentas.'),
    N('feliz', 'A mí me gusta el invierno. Combina con mi gorrito.'),
    D('risa', 'Pero si lo usas todo el año, jaja.'),
    N('molesta', '¡Oye! Es mi estilo.'),
  ],
  [
    N('normal', 'Oye, ¿y tu mascota? La que se parece a ti.'),
    D('normal', '¿ORI? Debe andar por la página escuchando música.'),
    N('serio', 'No lo habrás lanzado otra vez como pelota, ¿verdad?'),
    D('timida', '...Tal vez una o dos veces.'),
    N('molesta', '¡Pobrecito! Trátalo con cariño.'),
  ],
  [
    N('feliz', 'Si alguien visita tu pueblo, ¿qué le dirías?'),
    D('feliz', 'Que entre a mi casa: ahí están mis proyectos.'),
    D('normal', 'Y que si necesita una página web, un sistema o una app, me escriba sin miedo.'),
    N('risa', '¡Y que salude a Nathaly en la plaza!'),
  ],
]
// un comentario según el clima o la hora, antes de la conversación
function delMomento() {
  const G = window.__granja; if (!G) return []
  const est = Math.round(G.clima.est), t = G.clima.tiempo, noche = G.esNoche?.()
  if (t === 'tormenta') return [N('serio', 'Los truenos me dan un poquito de miedo... ¿te quedas un rato?')]
  if (t === 'lluvia') return [N('sorpresa', est === 3 ? '¡Mira cómo nieva! ¿Hacemos un muñeco como el de la granja?' : '¡Está lloviendo! Menos mal que mi gorrito abriga.')]
  if (noche) return [N('timida', 'Ya es de noche... las luciérnagas se ven lindas desde aquí.')]
  if (est === 3) return [N('feliz', '¡Todo está blanco! El invierno es mi estación favorita.')]
  return []
}
// en su casa (de noche o cuando llueve se va para allá con Kirara)
const EN_CASA = [
  [
    N('sorpresa', '¡Darlan! ¿Viniste hasta mi casa?'),
    D('normal', 'Vi la luz encendida y quise pasar a saludar.'),
    N('feliz', 'Pasa, pasa. Kirara te estaba esperando.'),
    D('risa', 'Seguro me espera a mí... o a las galletas.'),
    N('risa', '¡Jeje, a las galletas!'),
  ],
  [
    N('feliz', '¿Te gusta mi árbol? Ya sé que no es diciembre.'),
    D('feliz', 'Me encanta. Tu casa siempre se siente como Navidad.'),
    N('feliz', 'Esa es la idea: que todo el año se sienta así de bonito.'),
  ],
  [
    N('normal', 'Kirara se subió otra vez a mi cama. No hay quien la baje.'),
    D('risa', 'Es la dueña de la casa. Tú solo vives aquí.'),
    N('molesta', '¡Oye! Bueno... sí, tienes razón.'),
    N('feliz', 'Gracias por la visita, Darlan. Vuelve cuando quieras.'),
  ],
]
let turno = Number(localStorage.getItem('charla-nathaly')) || 0
export function charlaNathaly() {
  if (window.__granja?.juego?.modo === 'dentro') {
    const c = EN_CASA[turno % EN_CASA.length]
    turno++; try { localStorage.setItem('charla-nathaly', String(turno)) } catch {}
    return c
  }
  const c = CONVERSACIONES[turno % CONVERSACIONES.length]
  turno++; try { localStorage.setItem('charla-nathaly', String(turno)) } catch {}
  return [...delMomento(), ...c]
}
