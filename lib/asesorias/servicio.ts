import type { createAdminClient } from "@/lib/supabase/admin"
import { aInstante, diaSemana, generarTurnos } from "@/lib/asesorias/tiempo"
import type { ModalidadSesion } from "@/lib/asesorias/tipos"

type DB = ReturnType<typeof createAdminClient>

/** Anticipación mínima para reservar un turno. */
const ANTICIPACION_MS = 60 * 60 * 1000

export async function haySolapamiento(
  db: DB,
  profesionalId: string,
  inicio: Date,
  duracion: number,
  excluirId?: string,
): Promise<boolean> {
  const desde = new Date(inicio.getTime() - 240 * 60_000).toISOString()
  const hasta = new Date(inicio.getTime() + duracion * 60_000).toISOString()
  let q = db
    .from("asesoria_reservas")
    .select("id, fecha_hora, duracion_min")
    .eq("profesional_id", profesionalId)
    .in("estado", ["pendiente", "confirmada"])
    .gte("fecha_hora", desde)
    .lt("fecha_hora", hasta)
  if (excluirId) q = q.neq("id", excluirId)
  const { data } = await q
  const s = inicio.getTime()
  const e = s + duracion * 60_000
  return (data ?? []).some((r) => {
    const rs = new Date(r.fecha_hora).getTime()
    return s < rs + r.duracion_min * 60_000 && rs < e
  })
}

/** Turnos libres (HH:MM, hora de Paraguay) de un profesional activo para una fecha local y modalidad. */
export async function turnosLibres(
  db: DB,
  profesionalId: string,
  fecha: string,
  modalidad: ModalidadSesion,
): Promise<string[]> {
  const { data: prof } = await db
    .from("asesoria_profesionales")
    .select("duracion_min, activo")
    .eq("id", profesionalId)
    .maybeSingle()
  if (!prof?.activo) return []

  const { data: bloques } = await db
    .from("asesoria_disponibilidad")
    .select("hora_inicio, hora_fin")
    .eq("profesional_id", profesionalId)
    .eq("dia_semana", diaSemana(fecha))
    .in("modalidad", [modalidad, "ambas"])
  const candidatos = generarTurnos(bloques ?? [], prof.duracion_min)
  if (!candidatos.length) return []

  const inicioDia = aInstante(fecha, "00:00")
  const { data: ocupadas } = await db
    .from("asesoria_reservas")
    .select("fecha_hora, duracion_min")
    .eq("profesional_id", profesionalId)
    .in("estado", ["pendiente", "confirmada"])
    .gte("fecha_hora", new Date(inicioDia.getTime() - 240 * 60_000).toISOString())
    .lt("fecha_hora", new Date(inicioDia.getTime() + 24 * 3600_000).toISOString())

  const limite = Date.now() + ANTICIPACION_MS
  return candidatos.filter((hora) => {
    const s = aInstante(fecha, hora).getTime()
    if (s < limite) return false
    const e = s + prof.duracion_min * 60_000
    return !(ocupadas ?? []).some((r) => {
      const rs = new Date(r.fecha_hora).getTime()
      return s < rs + r.duracion_min * 60_000 && rs < e
    })
  })
}
