import { createAdminClient } from "@/lib/supabase/admin"
import { rangoMes } from "@/lib/asesorias/tiempo"
import type { AgendaPublica, BloqueDisponibilidad, ProfesionalDB, ReservaDB } from "@/lib/asesorias/tipos"

export interface DatosPanelAsesorias {
  mes: string
  profesionales: ProfesionalDB[]
  disponibilidad: BloqueDisponibilidad[]
  reservas: ReservaDB[]
  proximas: ReservaDB[]
}

/** Carga sólo los profesionales indicados (ya autorizados por el llamador). */
export async function getDatosPanel(profesionalIds: string[], mes: string): Promise<DatosPanelAsesorias> {
  const vacio = { mes, profesionales: [], disponibilidad: [], reservas: [], proximas: [] }
  if (!profesionalIds.length) return vacio

  const db = createAdminClient()
  const { desde, hasta } = rangoMes(mes)
  const [profs, disp, res, prox] = await Promise.all([
    db.from("asesoria_profesionales").select("*").in("id", profesionalIds).order("nombre"),
    db
      .from("asesoria_disponibilidad")
      .select("profesional_id, dia_semana, hora_inicio, hora_fin, modalidad")
      .in("profesional_id", profesionalIds)
      .order("dia_semana")
      .order("hora_inicio"),
    db
      .from("asesoria_reservas")
      .select("*")
      .in("profesional_id", profesionalIds)
      .gte("fecha_hora", desde)
      .lt("fecha_hora", hasta)
      .order("fecha_hora"),
    db
      .from("asesoria_reservas")
      .select("*")
      .in("profesional_id", profesionalIds)
      .in("estado", ["pendiente", "confirmada"])
      .gte("fecha_hora", new Date(Date.now() - 3 * 3600_000).toISOString())
      .order("fecha_hora")
      .limit(200),
  ])

  return {
    mes,
    profesionales: (profs.data ?? []).map((p) => ({
      ...p,
      precio_base: Number(p.precio_base),
      comision_pct: Number(p.comision_pct),
    })) as ProfesionalDB[],
    disponibilidad: (disp.data ?? []).map((b) => ({
      ...b,
      hora_inicio: String(b.hora_inicio).slice(0, 5),
      hora_fin: String(b.hora_fin).slice(0, 5),
    })) as BloqueDisponibilidad[],
    reservas: (res.data ?? []).map((r) => ({ ...r, precio: Number(r.precio) })) as ReservaDB[],
    proximas: (prox.data ?? []).map((r) => ({ ...r, precio: Number(r.precio) })) as ReservaDB[],
  }
}

/** Profesionales visibles para el cliente: sólo activos, con sus días por modalidad. */
export async function getProfesionalesActivos(): Promise<Record<string, AgendaPublica>> {
  const db = createAdminClient()
  const { data } = await db.from("asesoria_profesionales").select("id, precio_base, duracion_min").eq("activo", true)
  const ids = (data ?? []).map((p) => p.id as string)
  if (!ids.length) return {}

  const { data: bloques } = await db
    .from("asesoria_disponibilidad")
    .select("profesional_id, dia_semana, modalidad")
    .in("profesional_id", ids)

  return Object.fromEntries(
    (data ?? []).map((p) => {
      const online = new Set<number>()
      const presencial = new Set<number>()
      for (const b of bloques ?? []) {
        if (b.profesional_id !== p.id) continue
        if (b.modalidad !== "presencial") online.add(b.dia_semana)
        if (b.modalidad !== "online") presencial.add(b.dia_semana)
      }
      return [
        p.id,
        {
          precio: Number(p.precio_base),
          duracion: p.duracion_min as number,
          dias: { online: [...online].sort(), presencial: [...presencial].sort() },
        },
      ]
    }),
  )
}
