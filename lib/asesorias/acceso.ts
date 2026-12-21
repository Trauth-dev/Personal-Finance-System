import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { esAdmin } from "@/lib/admin/config"

export interface AccesoAsesorias {
  user: { id: string; email: string } | null
  admin: boolean
  /** Profesionales que esta cuenta puede gestionar (todos si es admin). */
  profesionalIds: string[]
}

/** Valida la sesión contra Supabase y resuelve permisos por email confirmado. */
export async function obtenerAcceso(): Promise<AccesoAsesorias> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { user: null, admin: false, profesionalIds: [] }

  const email = user.email.trim().toLowerCase()
  const sesion = { id: user.id, email }
  if (!user.email_confirmed_at) return { user: sesion, admin: false, profesionalIds: [] }

  const db = createAdminClient()
  const admin = esAdmin(email)
  const consulta = db.from("asesoria_profesionales").select("id")
  const { data } = admin ? await consulta : await consulta.eq("email", email)
  return { user: sesion, admin, profesionalIds: (data ?? []).map((p) => p.id as string) }
}

export function puedeGestionar(acceso: AccesoAsesorias, profesionalId: string): boolean {
  return acceso.admin || acceso.profesionalIds.includes(profesionalId)
}
