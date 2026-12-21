import { partesLocales } from "@/lib/asesorias/tiempo"
import { telefonoWhatsApp, type EstadoReserva, type ReservaDB } from "@/lib/asesorias/tipos"

const gs = new Intl.NumberFormat("es-PY", { maximumFractionDigits: 0 })
export const fmtGs = (n: number) => `Gs ${gs.format(Math.round(n))}`

export function fmtHoras(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Fecha legible a partir de "YYYY-MM-DD" sin depender de la zona del navegador. */
export function fmtDia(fecha: string, largo = false): string {
  return new Intl.DateTimeFormat("es-PY", {
    timeZone: "UTC",
    weekday: largo ? "long" : "short",
    day: "numeric",
    month: largo ? "long" : "short",
  }).format(new Date(`${fecha}T12:00:00Z`))
}

export function fmtMes(mes: string): string {
  return new Intl.DateTimeFormat("es-PY", { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(`${mes}-15T12:00:00Z`),
  )
}

export function moverMes(mes: string, delta: number): string {
  const [y, m] = mes.split("-").map(Number)
  const total = y * 12 + (m - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`
}

export function enlaceWhatsApp(reserva: ReservaDB, profesionalNombre: string): string | null {
  const numero = telefonoWhatsApp(reserva.cliente_telefono)
  if (!numero) return null
  const { fecha, hora } = partesLocales(reserva.fecha_hora)
  const nombre = reserva.cliente_nombre.split(" ")[0]
  const texto =
    `Hola ${nombre}, te escribe ${profesionalNombre} de Prospera+ por tu sesión de ${reserva.area} ` +
    `del ${fmtDia(fecha, true)} a las ${hora} (${reserva.modalidad}).`
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

export const ESTADO_ESTILO: Record<EstadoReserva, string> = {
  pendiente: "border-amber-300 bg-amber-50 text-amber-800",
  confirmada: "border-emerald-300 bg-emerald-50 text-emerald-800",
  completada: "border-border bg-muted text-foreground",
  cancelada: "border-destructive/30 bg-destructive/10 text-destructive",
}
