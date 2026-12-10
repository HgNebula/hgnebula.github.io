// Composiciones originales para el pueblo: una por estación (y el bosque), cada una con su arreglo de día y de noche.
// Estilo: JRPG de 16 bits con síntesis FM (campanas, arpa, piano eléctrico, flauta) y arpegios que fluyen, sin batería pesada.
// Melodías propias: ninguna copia la de otro juego; solo comparten el estilo.
//
// Formato
// - acordes: uno por compás ('C', 'Am', 'Fmaj7', 'Bm7', 'Asus4', 'D7', 'Gm'…).
// - melodia: un texto por compás con 8 corcheas: nota ('A5', 'F#4', 'Bb5'), '-' = se sostiene la anterior, '.' = silencio.
// - dia / noche: el arreglo (tempo, instrumentos, volúmenes y patrones). La noche hereda del día lo que no cambie.
//   arp.patron: qué nota del acorde suena en cada corchea (0 = la más grave; null = nada).
//   bajo.golpes: corchea → intervalo sobre la raíz (0 = raíz, 7 = quinta, 12 = octava).
//   doble: la melodía repetida por otro instrumento (oct = semitonos), solo en las vueltas impares para variar.
//   nivel: volumen de esa versión (para que todas suenen parejas; la noche, un poco más baja).
//   arp.dieci: 16 posiciones = el arpegio en semicorcheas (dos notas por corchea), para arpas que corren sin parar.
//   Instrumentos: flauta, campana, caja (de música), epiano, arpa, marimba, guitarra, bajo; pad = colchón de acordes.

export const TEMAS = {
  // Primavera: alegre y fresca (Fa mayor), flauta con arpa saltarina
  primavera: {
    acordes: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C', 'F', 'F'],
    melodia: [
      'A5 - C6 - A5 G5 F5 -', 'G5 - E5 - C5 - - .', 'D5 - F5 - A5 - G5 F5', 'G5 - - - . . F5 G5',
      'A5 - C6 - D6 C6 A5 -', 'G5 - A5 G5 E5 - C5 -', 'D5 - F5 - G5 - A5 G5', 'G5 - - - - - . .',
      'F5 - A5 - D6 - C6 A5', 'Bb5 - A5 G5 F5 - D5 -', 'C5 - F5 - A5 - G5 F5', 'E5 - G5 - C6 - - .',
      'D6 - C6 Bb5 A5 - G5 -', 'A5 G5 F5 - E5 - G5 -', 'F5 - - - A5 G5 F5 -', 'F5 - - - . . . .',
    ],
    dia: {
      nivel: 0.98,
      bpm: 100, swing: 0.08, filtro: 6000,
      mel: { inst: 'flauta', vol: 0.07 }, doble: { inst: 'campana', vol: 0.022, oct: 12 },
      arp: { inst: 'arpa', vol: 0.045, base: 60, patron: [0, 1, 2, 3, 2, 1, 2, 1] },
      bajo: { inst: 'bajo', vol: 0.11, golpes: { 0: 0, 4: 7 } }, pad: { vol: 0.018 },
      perc: { shaker: [2, 6], vol: 0.012 },
    },
    noche: {
      nivel: 1.42,
      bpm: 80, swing: 0, filtro: 2600,
      mel: { inst: 'caja', vol: 0.05 }, doble: null,
      arp: { inst: 'arpa', vol: 0.03, base: 60, patron: [0, null, 2, null, 3, null, 2, null] },
      bajo: { inst: 'bajo', vol: 0.09, golpes: { 0: 0 } }, pad: { vol: 0.03 }, perc: null,
    },
  },

  // Verano: la más movida (Re mayor), marimba con ritmo «swing», guitarra y percusión ligera
  verano: {
    acordes: ['D', 'G', 'Bm', 'A', 'D', 'G', 'Em', 'A', 'G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D'],
    melodia: [
      'F#5 A5 - F#5 D6 - A5 -', 'B5 - A5 G5 - D5 E5 -', 'F#5 - D5 - B4 - D5 F#5', 'E5 - - - C#5 D5 E5 -',
      'F#5 A5 - F#5 D6 - E6 -', 'D6 - B5 - G5 - A5 B5', 'G5 - F#5 E5 - B4 E5 -', 'A5 - - - . E5 F#5 G5',
      'B5 - - A5 G5 - D5 -', 'C#6 - - B5 A5 - E5 -', 'A5 - F#5 - C#5 - F#5 A5', 'B5 - A5 - F#5 - D5 -',
      'G5 A5 B5 - D6 - B5 -', 'C#6 - B5 A5 - E5 F#5 G5', 'F#5 - D5 - A5 - F#5 E5', 'D5 - - - . . . .',
    ],
    dia: {
      nivel: 0.83,
      bpm: 112, swing: 0.2, filtro: 7000,
      mel: { inst: 'marimba', vol: 0.09 }, doble: { inst: 'flauta', vol: 0.03, oct: 12 },
      arp: { inst: 'guitarra', vol: 0.035, base: 55, patron: [0, 2, 1, 2, 0, 2, 1, 2] },
      bajo: { inst: 'bajo', vol: 0.12, golpes: { 0: 0, 3: 7, 4: 0, 6: 12 } }, pad: { vol: 0.012 },
      perc: { shaker: [1, 3, 5, 7], bombo: [0, 4], vol: 0.014 },
    },
    noche: {
      nivel: 0.93,
      bpm: 90, swing: 0.15, filtro: 2400,
      mel: { inst: 'epiano', vol: 0.06 }, doble: null,
      arp: { inst: 'epiano', vol: 0.022, base: 57, patron: [0, null, 1, null, 2, null, 1, null] },
      bajo: { inst: 'bajo', vol: 0.1, golpes: { 0: 0, 4: 7 } }, pad: { vol: 0.03 },
      perc: { shaker: [3, 7], vol: 0.006 },
    },
  },

  // Otoño: nostálgica (La dórico, entre mayor y menor), guitarra punteada sobre piano eléctrico
  otono: {
    acordes: ['Am', 'D', 'C', 'G', 'Am', 'D', 'F', 'E', 'F', 'G', 'Em', 'Am', 'F', 'G', 'Esus4', 'E'],
    melodia: [
      'E5 - - D5 C5 - B4 -', 'A4 - - - F#5 - E5 -', 'G5 - E5 - C5 - D5 E5', 'D5 - - - - - . .',
      'E5 - - D5 C5 - B4 -', 'A4 - B4 - C5 - D5 F#5', 'A5 - G5 - F5 - E5 -', 'E5 - - - G#4 - B4 -',
      'C5 - - - A5 - G5 F5', 'G5 - - - B4 - D5 G5', 'E5 - G5 - B5 - A5 G5', 'A5 - - - E5 - . .',
      'F5 - E5 - D5 - C5 -', 'D5 - E5 - G5 - - .', 'A5 - - - G#5 - - .', 'B5 - - - E5 - . .',
    ],
    dia: {
      nivel: 1.29,
      bpm: 84, swing: 0.1, filtro: 4500,
      mel: { inst: 'guitarra', vol: 0.08 }, doble: { inst: 'flauta', vol: 0.03, oct: 0 },
      arp: { inst: 'epiano', vol: 0.032, base: 57, patron: [0, 2, 1, 2, 3, 2, 1, 2] },
      bajo: { inst: 'bajo', vol: 0.1, golpes: { 0: 0, 4: 7 } }, pad: { vol: 0.022 },
      perc: { shaker: [3, 7], vol: 0.008 },
    },
    noche: {
      nivel: 1.35,
      bpm: 70, swing: 0, filtro: 2000,
      mel: { inst: 'epiano', vol: 0.055 }, doble: null,
      arp: { inst: 'arpa', vol: 0.03, base: 57, patron: [0, null, 1, null, 2, null, null, null] },
      bajo: { inst: 'bajo', vol: 0.09, golpes: { 0: 0 } }, pad: { vol: 0.035 }, perc: null,
    },
  },

  // Invierno: cristalina y tranquila (Mi menor), caja de música con campanas y un colchón cálido
  invierno: {
    acordes: ['Em', 'Cmaj7', 'G', 'D', 'Em', 'Cmaj7', 'Am7', 'B', 'C', 'D', 'G', 'Em', 'C', 'D', 'Bsus4', 'B'],
    melodia: [
      'B5 - - - E6 - D6 B5', 'G5 - - - - - . .', 'D6 - - - B5 - A5 G5', 'F#5 - - - A5 - - .',
      'B5 - - - E6 - F#6 G6', 'F#6 - E6 - B5 - - .', 'C6 - - - B5 - A5 E5', 'F#5 - - - D#5 - - .',
      'E5 - G5 - C6 - B5 -', 'A5 - - - F#5 - D5 -', 'G5 - B5 - D6 - B5 A5', 'B5 - - - - - . .',
      'E6 - D6 - C6 - B5 -', 'A5 - - B5 A5 - F#5 -', 'E5 - - - F#5 - - .', 'D#5 - - - F#5 - B5 -',
    ],
    dia: {
      nivel: 2,
      bpm: 72, swing: 0, filtro: 5000,
      mel: { inst: 'caja', vol: 0.06 }, doble: { inst: 'campana', vol: 0.02, oct: -12 },
      arp: { inst: 'campana', vol: 0.02, base: 64, patron: [0, null, 2, null, 1, null, 3, null] },
      bajo: { inst: 'bajo', vol: 0.08, golpes: { 0: 0 } }, pad: { vol: 0.035 }, perc: null,
    },
    noche: {
      nivel: 1.7,
      bpm: 60, filtro: 1800,
      mel: { inst: 'campana', vol: 0.04 }, doble: null,
      arp: { inst: 'caja', vol: 0.018, base: 64, patron: [0, null, null, null, 2, null, null, null] },
      bajo: { inst: 'bajo', vol: 0.06, golpes: { 0: 0 } }, pad: { vol: 0.045 },
    },
  },

  // Bosque profundo (suena al entrar al bosque): etérea y agridulce, de santuario. Re mayor con séptimas mayores,
  // suspensiones y un acorde prestado (Sol menor) que le da la nostalgia; arpa que fluye sin parar y flauta encima.
  bosque: {
    acordes: ['Dmaj7', 'Bm7', 'Gmaj7', 'Asus4', 'Dmaj7', 'F#m7', 'Gmaj7', 'A', 'Bm7', 'Gmaj7', 'Em7', 'A', 'Gmaj7', 'Gm', 'Em7', 'Asus4'],
    melodia: [
      'A5 - - - - - F#5 G5', 'A5 - - - F#5 - D5 -', 'B4 - - - D5 - F#5 -', 'E5 - - - - - . .',
      'A5 - - - - - B5 C#6', 'A5 - - - E5 - F#5 -', 'D5 - - - B4 - D5 F#5', 'E5 - - - - - . .',
      'F#5 - - - D6 - C#6 B5', 'A5 - - - F#5 - D5 -', 'G5 - - - F#5 - E5 D5', 'C#5 - - - E5 - A5 -',
      'B5 - - - A5 - F#5 -', 'Bb5 - - - A5 - G5 -', 'F#5 - - - E5 - D5 -', 'E5 - - - - - . .',
    ],
    dia: {
      nivel: 1.2,
      bpm: 76, swing: 0, filtro: 5500,
      mel: { inst: 'flauta', vol: 0.065 }, doble: { inst: 'campana', vol: 0.02, oct: 12 },
      arp: { inst: 'arpa', vol: 0.045, base: 57, patron: [0, 1, 2, 3, 4, 3, 2, 1] },
      bajo: { inst: 'bajo', vol: 0.09, golpes: { 0: 0 } }, pad: { vol: 0.04 }, perc: null,
    },
    noche: {
      nivel: 1.3,
      bpm: 64, filtro: 2200,
      mel: { inst: 'epiano', vol: 0.05 }, doble: null,
      arp: { inst: 'campana', vol: 0.022, base: 57, patron: [0, null, 2, null, 4, null, 2, null] },
      pad: { vol: 0.05 },
    },
  },

  // Manantial de las hadas (junto al estanque del bosque): suspendida y luminosa, en Mi mayor con séptimas mayores.
  // Un arpa en semicorcheas sube y baja dos octavas sin parar; el La menor con sexta (prestado) es el destello mágico.
  // Melodía larga y lenta de flauta con campanas una octava arriba. Composición propia.
  manantial: {
    acordes: ['Emaj7', 'G#m7', 'Amaj7', 'Bsus4', 'Emaj7', 'C#m7', 'Amaj7', 'Am6', 'F#m7', 'G#m7', 'Amaj7', 'B', 'C#m7', 'Amaj7', 'Am6', 'Bsus4'],
    melodia: [
      'G#5 - - - B5 - D#6 -', 'C#6 - - - B5 - G#5 -', 'A5 - - - C#6 - E6 -', 'F#6 - - - E6 - - .',
      'G#6 - - - F#6 - D#6 -', 'E6 - - - C#6 - B5 -', 'C#6 - - - E6 - G#6 -', 'F#6 - - - E6 - C6 -',
      'A5 - - - C#6 - E6 -', 'D#6 - - - B5 - G#5 -', 'C#6 - - - B5 - A5 -', 'B5 - - - D#6 - F#6 -',
      'G#6 - - - E6 - C#6 -', 'E6 - - - C#6 - A5 -', 'C6 - - - B5 - A5 -', 'B5 - - - - - . .',
    ],
    dia: {
      nivel: 1.25,
      bpm: 66, swing: 0, filtro: 6500,
      mel: { inst: 'flauta', vol: 0.04 }, doble: { inst: 'arpa', vol: 0.045, oct: 12 }, // el arpa manda: arpegios y la melodía doblada una octava arriba
      arp: { inst: 'arpa', vol: 0.078, base: 52, dieci: [0, 1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1, 0] },
      bajo: { inst: 'bajo', vol: 0.07, golpes: { 0: 0 } }, pad: { vol: 0.045 }, perc: null,
    },
    noche: {
      nivel: 1.3,
      bpm: 58, filtro: 3800,
      mel: { inst: 'arpa', vol: 0.072 }, doble: { inst: 'campana', vol: 0.02, oct: 12 },
      arp: { inst: 'arpa', vol: 0.06, base: 52, dieci: [0, 2, 4, 6, 7, 5, 3, 1, 0, 2, 4, 6, 7, 5, 3, 1] },
      pad: { vol: 0.055 },
    },
  },

  // Playa: tranquila y soleada, con aire de bossa (Sol mayor con séptimas). Marimba al frente, guitarra punteada,
  // bajo que salta a la octava y un shaker suave. De noche, piano eléctrico y más calma. Composición propia.
  playa: {
    acordes: ['Gmaj7', 'Em7', 'Am7', 'D7', 'Gmaj7', 'Em7', 'Cmaj7', 'D7', 'Bm7', 'Em7', 'Am7', 'D7', 'Cmaj7', 'Bm7', 'Am7', 'D7'],
    melodia: [
      'B5 - D6 - B5 A5 G5 -', 'E5 - G5 - B5 - - .', 'C6 - B5 A5 G5 - E5 -', 'F#5 - - - . . D5 E5',
      'F#5 G5 B5 - D6 - B5 -', 'G5 - E5 - D5 - E5 G5', 'E5 - G5 - B5 - A5 G5', 'A5 - - - . . . .',
      'D6 - C6 B5 A5 - F#5 -', 'G5 - B5 - E6 - D6 B5', 'C6 - B5 - A5 - G5 E5', 'F#5 - A5 - D6 - - .',
      'E6 - D6 C6 B5 - G5 -', 'A5 - B5 - F#5 - D5 -', 'E5 - G5 - A5 - C6 B5', 'A5 - - - F#5 - . .',
    ],
    dia: {
      nivel: 1.05,
      bpm: 96, swing: 0.12, filtro: 5500,
      mel: { inst: 'marimba', vol: 0.08 }, doble: { inst: 'flauta', vol: 0.03 },
      arp: { inst: 'guitarra', vol: 0.04, base: 55, patron: [0, null, 2, 1, null, 2, 1, null] },
      bajo: { inst: 'bajo', vol: 0.11, golpes: { 0: 0, 3: 7, 4: 12, 6: 7 } }, pad: { vol: 0.014 },
      perc: { shaker: [1, 3, 5, 7], vol: 0.012 },
    },
    noche: {
      nivel: 1.35,
      bpm: 80, swing: 0.06, filtro: 2800,
      mel: { inst: 'epiano', vol: 0.05 }, doble: null,
      arp: { inst: 'guitarra', vol: 0.03, base: 55, patron: [0, null, 2, null, 1, null, 2, null] },
      bajo: { inst: 'bajo', vol: 0.09, golpes: { 0: 0, 4: 7 } }, pad: { vol: 0.025 }, perc: null,
    },
  },

  // Cripta: casi silencio. Un colchón grave muy bajo, un bajo que late una vez por compás y campanas sueltas,
  // lejanas, con el Mi mayor (la sensible Sol#) y el Sib prestado para que nunca termine de sentirse a salvo.
  cripta: {
    acordes: ['Am', 'Am', 'Fmaj7', 'E', 'Dm', 'Am', 'Bb', 'E'],
    melodia: [
      'E5 - - - - - - -', '. . . . . . . .', '. . . . C6 - - -', 'B5 - - - G#5 - - -',
      '. . . . . . . .', 'A5 - - - . . . .', '. . . . . . Bb5 -', 'G#5 - - - - - - -',
    ],
    dia: {
      nivel: 1.3,
      bpm: 52, swing: 0, filtro: 1800,
      mel: { inst: 'campana', vol: 0.028, oct: -12 },
      bajo: { inst: 'bajo', vol: 0.08, golpes: { 0: 0 } }, pad: { vol: 0.032 }, perc: null,
    },
  },

  // Jefe (el ojo de la cámara): rápida y tensa, en Re menor con La mayor de dominante. Marimba en semicorcheas,
  // bajo en corcheas que empuja, bombo en cada tiempo fuerte y una melodía de flauta que sube al agudo. Composición propia.
  jefe: {
    acordes: ['Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Am', 'Gm', 'Bb', 'A', 'A'],
    melodia: [
      'D5 - F5 - A5 - D6 -', 'C6 - Bb5 - A5 - F5 -', 'G5 - E5 - C5 - E5 G5', 'A5 - - - . . A5 C6',
      'D6 - C6 - A5 - F5 A5', 'Bb5 - D6 - F6 - D6 -', 'D6 - Bb5 - G5 - Bb5 D6', 'C#6 - - - E6 - C#6 -',
      'D6 - - F6 D6 - Bb5 -', 'C6 - - E6 C6 - G5 -', 'A5 - D6 - F6 - E6 D6', 'E6 - - - C6 - A5 -',
      'Bb5 - A5 - G5 - Bb5 -', 'D6 - C6 - Bb5 - D6 -', 'E6 - D6 - C#6 - A5 -', 'E5 - A5 - C#6 - E6 -',
    ],
    dia: {
      nivel: 0.85,
      bpm: 150, swing: 0, filtro: 7000,
      mel: { inst: 'flauta', vol: 0.06 }, doble: { inst: 'campana', vol: 0.02, oct: 12 },
      arp: { inst: 'marimba', vol: 0.04, base: 50, dieci: [0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 2, 1, 3, 5, 3] },
      bajo: { inst: 'bajo', vol: 0.12, golpes: { 0: 0, 1: 0, 2: 12, 3: 0, 4: 0, 5: 0, 6: 12, 7: 7 } }, pad: { vol: 0.015 },
      perc: { shaker: [1, 3, 5, 7], bombo: [0, 4], vol: 0.014 },
    },
  },
}
