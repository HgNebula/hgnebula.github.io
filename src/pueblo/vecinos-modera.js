// Filtro de nombres y frases: insultos y groserías comunes (español e inglés), enlaces y spam.
// El texto se «aplana» (sin tildes, minúsculas, números y símbolos que imitan letras → letras: p3rr0 → perro)
// y se compara palabra por palabra: las raíces deben estar al INICIO de una palabra (así «computadora» no choca con «puta»)
// y algunas solo cuentan como palabra entera («anal» no bloquea «analista»). Las letras sueltas se juntan («p u t a»).
// No es perfecto (ningún filtro lo es); si algo se cuela, se borra a mano desde la base.

// raíz: bloquea cualquier palabra que empiece así
const RAICES = [
  'puta', 'puto', 'verga', 'vrga', 'pinga', 'chinga', 'pendej', 'cabron', 'culer', 'culia', 'mierd', 'marica', 'gonorrea', 'carechimba',
  'mamaguevo', 'mamahuevo', 'malparid', 'hijueput', 'hijodeput', 'conchetumare', 'conchesumare', 'pajer', 'follar', 'cojud', 'huevon', 'weon',
  'aweona', 'imbecil', 'estupid', 'retrasad', 'subnormal', 'sudaca', 'panchit', 'hitler', 'violar', 'violad', 'pedofil', 'suicid',
  'matate', 'muerete', 'vagina', 'porno', 'semen', 'orgasm', 'nudes', 'onlyfans',
  'fuck', 'shit', 'bitch', 'cunt', 'pussy', 'whore', 'slut', 'nigg', 'faggot', 'porn', 'asshole', 'bastard', 'motherf',
]
// palabra entera: solo si la palabra es exactamente esta
const ENTERAS = ['cono', 'concha', 'joto', 'zorra', 'perra', 'polla', 'mamada', 'pene', 'teta', 'tetas', 'anal', 'sexo', 'sex', 'xxx',
  'ctm', 'hdp', 'kys', 'fag', 'dick', 'cock', 'rape', 'nazi', 'idiota', 'retard', 'retarded', 'mongol', 'maricon', 'putas', 'putos']

const SIMBOLOS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e' }
const base = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[0134578@$!|€]/g, (c) => SIMBOLOS[c])
const tres = (t) => t.replace(/(.)\1{2,}/g, '$1$1') // perrrrra → perra
const uno = (t) => t.replace(/(.)\1+/g, '$1') // puuuta → puta (solo se usa con raíces sin letras dobles)

function palabrasDe(t) {
  const ps = t.split(/[^a-zñ]+/).filter(Boolean), out = [...ps]
  // letras sueltas seguidas («p u t a», «p.u.t.a») se juntan en una palabra
  let run = ''
  for (const p of [...ps, '--']) { if (p.length === 1) run += p; else { if (run.length > 2) out.push(run); run = '' } }
  return out
}
const LISTA = [
  ...RAICES.map((r) => ({ r, entera: false })),
  ...ENTERAS.map((r) => ({ r, entera: true })),
]

// devuelve el motivo si el texto no se acepta, o null si está bien
export function revisa(t) {
  if (!t) return null
  if (/(https?:|www\.|\.(com|net|org|io|xyz|ru|ly|gg|me)\b|@\w{3,}|discord|telegram|whatsapp|t\.me)/i.test(t)) return 'enlace'
  const b = base(t), dos = palabrasDe(tres(b)), una = palabrasDe(uno(b))
  for (const { r, entera } of LISTA) {
    const simple = uno(r) === r // sin letras dobles: se puede comparar también con la versión de letras únicas
    const coincide = (ps, rr) => ps.some((p) => (entera ? p === rr : p.startsWith(rr)))
    if (coincide(dos, r) || (simple && coincide(una, r))) return 'palabra'
  }
  if (/(.)\1{5,}/u.test(t)) return 'spam'
  return null
}

// nombres que nadie puede usar: los personajes del pueblo y cualquier cosa que parezca oficial
const RESERVADOS = ['darlan', 'darlangarces', 'nathaly', 'ori', 'kirara', 'admin', 'administrador', 'moderador', 'mod', 'staff', 'soporte', 'oficial', 'sistema', 'cloudflare', 'anthropic', 'claude']
export function revisaNombre(t) {
  const plano = base(t).replace(/[^a-zñ]+/g, '')
  if (RESERVADOS.some((r) => plano === r || plano.startsWith(r) && r.length > 3)) return 'reservado'
  return revisa(t)
}
