// Paraguay usa UTC-3 todo el año (sin horario de verano desde 2024).
export const OFFSET_PY = "-03:00"
const OFFSET_MS = 3 * 60 * 60 * 1000

export const DIAS_LARGOS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/
const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export function esFecha(v: unknown): v is string {
  return typeof v === "string" && FECHA_RE.test(v) && !Number.isNaN(new Date(`${v}T12:00:00Z`).getTime())
}

export function esHora(v: unknown): v is string {
  return typeof v === "string" && HORA_RE.test(v)
}

export function aInstante(fecha: string, hora: string): Date {
  return new Date(`${fecha}T${hora}:00${OFFSET_PY}`)
}

export function partesLocales(iso: string | Date): { fecha: string; hora: string; dia: number } {
  const local = new Date(new Date(iso).getTime() - OFFSET_MS)
  const s = local.toISOString()
  return { fecha: s.slice(0, 10), hora: s.slice(11, 16), dia: local.getUTCDay() }
}

export function diaSemana(fecha: string): number {
  return new Date(`${fecha}T12:00:00Z`).getUTCDay()
}

export function aMinutos(hora: string): number {
  const [h, m] = hora.slice(0, 5).split(":").map(Number)
  return h * 60 + m
}

export function deMinutos(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`
}

export function generarTurnos(bloques: { hora_inicio: string; hora_fin: string }[], duracion: number): string[] {
  const turnos = new Set<string>()
  for (const b of bloques) {
    const fin = aMinutos(b.hora_fin)
    for (let t = aMinutos(b.hora_inicio); t + duracion <= fin; t += duracion) turnos.add(deMinutos(t))
  }
  return [...turnos].sort()
}

/** Rango [inicio, fin) en UTC para un mes local "YYYY-MM". */
export function rangoMes(mes: string): { desde: string; hasta: string } {
  const [y, m] = mes.split("-").map(Number)
  const siguiente = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`
  return { desde: aInstante(`${mes}-01`, "00:00").toISOString(), hasta: aInstante(`${siguiente}-01`, "00:00").toISOString() }
}

export function mesActual(): string {
  return partesLocales(new Date()).fecha.slice(0, 7)
}

export function esMes(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
}
