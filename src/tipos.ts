export interface Proyecto {
  nombre: string
  resumen: string
  estado: string
  tecnologia: string[]
  brillo: number
  privada: boolean
  /** Botón "Abrir" de la ficha: va a la página del proyecto (se muestra aunque sea privada). */
  abrir?: { texto: string; url: string }
  enlaces: { texto: string; url: string }[]
  /** Imagen de portada de la ficha (ruta relativa dentro de public/). */
  imagen?: string
}

export interface Estrella {
  id: string
  constelacion: string
  posicion: [number, number, number]
  color: string
  tamano: number
  proyecto: Proyecto | null
}

export interface Constelacion {
  id: string
  nombre: string
  descripcion: string
  enlaces: [string, string][]
}
