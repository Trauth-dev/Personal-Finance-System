export type EstadoReserva = "pendiente" | "confirmada" | "cancelada" | "completada"

export interface ProfesionalDB {
  id: string
  nombre: string
  area: string
  email: string | null
  telefono: string | null
  precio_base: number
  comision_pct: number
  duracion_min: number
  activo: boolean
}

export type ModalidadSesion = "online" | "presencial"
export type ModalidadBloque = ModalidadSesion | "ambas"

export const MODALIDADES_BLOQUE: ModalidadBloque[] = ["online", "presencial", "ambas"]

export function esModalidadBloque(v: unknown): v is ModalidadBloque {
  return v === "online" || v === "presencial" || v === "ambas"
}

export function esModalidadSesion(v: unknown): v is ModalidadSesion {
  return v === "online" || v === "presencial"
}

export interface BloqueDisponibilidad {
  profesional_id: string
  dia_semana: number
  hora_inicio: string
  hora_fin: string
  modalidad: ModalidadBloque
}

/** Lo que el cliente necesita saber de un profesional con agenda abierta. */
export interface AgendaPublica {
  precio: number
  duracion: number
  /** Días de la semana (0 = domingo) con horarios para cada modalidad. */
  dias: Record<ModalidadSesion, number[]>
}

export interface ReservaDB {
  id: string
  profesional_id: string
  user_id: string | null
  cliente_nombre: string
  cliente_email: string | null
  cliente_telefono: string | null
  area: string
  servicio: string | null
  temas: string[]
  modalidad: "online" | "presencial"
  fecha_hora: string
  duracion_min: number
  primera_sesion: boolean
  precio: number
  estado: EstadoReserva
  notas_cliente: string | null
  notas_profesional: string | null
  motivo_cancelacion: string | null
  cancelada_por: string | null
  created_at: string
}

export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string }

export const ESTADO_LABEL: Record<EstadoReserva, string> = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  cancelada: "Cancelada",
  completada: "Completada",
}

export interface MetricasProfesional {
  sesiones: number
  minutos: number
  bruto: number
  comision: number
  neto: number
  pendientes: number
  montoPendiente: number
  canceladas: number
}

/** Ingresos = sesiones confirmadas o completadas. Pendientes se muestran como potencial aparte. */
export function calcularMetricas(reservas: ReservaDB[], comisionPct: number): MetricasProfesional {
  const m: MetricasProfesional = {
    sesiones: 0, minutos: 0, bruto: 0, comision: 0, neto: 0, pendientes: 0, montoPendiente: 0, canceladas: 0,
  }
  for (const r of reservas) {
    const precio = Number(r.precio) || 0
    if (r.estado === "confirmada" || r.estado === "completada") {
      m.sesiones++
      m.minutos += r.duracion_min
      m.bruto += precio
    } else if (r.estado === "pendiente") {
      m.pendientes++
      m.montoPendiente += precio
    } else {
      m.canceladas++
    }
  }
  m.comision = Math.round((m.bruto * comisionPct) / 100)
  m.neto = m.bruto - m.comision
  return m
}

/** Convierte un teléfono paraguayo a formato internacional para wa.me. */
export function telefonoWhatsApp(telefono: string | null | undefined): string | null {
  if (!telefono) return null
  let d = telefono.replace(/\D/g, "")
  if (!d) return null
  if (d.startsWith("00")) d = d.slice(2)
  if (d.startsWith("0")) d = `595${d.slice(1)}`
  else if (d.length === 9 && d.startsWith("9")) d = `595${d}`
  return d.length >= 10 ? d : null
}
