const ZONA_PY = "America/Asuncion"

const formatoDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_PY,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** Fecha de hoy en Paraguay como "yyyy-MM-dd", sin importar la zona del servidor o del navegador. */
export function hoyPy(fecha: Date = new Date()): string {
  return formatoDia.format(fecha)
}

/** Año y mes (1-12) actuales en Paraguay. */
export function mesActualPy(fecha: Date = new Date()): { anio: number; mes: number } {
  const [anio, mes] = hoyPy(fecha).split("-").map(Number)
  return { anio, mes }
}

/** Claves "yyyy-MM" de los últimos `cantidad` meses en Paraguay, del más antiguo al actual. */
export function ultimosMesesPy(cantidad: number, fecha: Date = new Date()): string[] {
  const { anio, mes } = mesActualPy(fecha)
  return Array.from({ length: cantidad }, (_, i) => {
    const indice = anio * 12 + (mes - 1) - (cantidad - 1 - i)
    return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, "0")}`
  })
}
