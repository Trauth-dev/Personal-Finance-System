import { timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { enviarPushAUsuario } from "@/lib/push/servidor"

export const dynamic = "force-dynamic"
export const maxDuration = 30

type Recordatorio = { user_id: string; clave: string; titulo: string; cuerpo: string; url: string }

const secretoCoincide = (recibido: string, esperado: string) => {
  const a = Buffer.from(recibido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Lo llama pg_cron cada minuto (solo cuando hay avisos pendientes) con un secreto guardado en `app_config`. */
export async function POST(request: Request) {
  const admin = createAdminClient()
  const recibido = request.headers.get("x-cron-secret") ?? ""

  const { data: config } = await admin.from("app_config").select("valor").eq("clave", "cron_secret").maybeSingle()
  if (!config?.valor || !recibido || !secretoCoincide(recibido, config.valor)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }

  const { data: pendientes, error } = await admin.rpc("fin_recordatorios_pendientes")
  if (error) {
    console.error("Error obteniendo recordatorios:", error)
    return NextResponse.json({ error: "Error interno" }, { status: 500 })
  }
  const lista = (pendientes ?? []) as Recordatorio[]
  if (!lista.length) return NextResponse.json({ enviados: 0 })

  // Reservar cada aviso antes de enviarlo: si dos ejecuciones se solapan, solo una lo envía.
  const { data: reservados } = await admin
    .from("notificaciones_enviadas")
    .upsert(
      lista.map((r) => ({ user_id: r.user_id, clave: r.clave })),
      { onConflict: "user_id,clave", ignoreDuplicates: true },
    )
    .select("user_id, clave")

  const clavesReservadas = new Set((reservados ?? []).map((r) => `${r.user_id}|${r.clave}`))
  const aEnviar = lista.filter((r) => clavesReservadas.has(`${r.user_id}|${r.clave}`))

  let enviados = 0
  for (const r of aEnviar) {
    const res = await enviarPushAUsuario(admin, r.user_id, {
      title: r.titulo,
      body: r.cuerpo,
      url: r.url,
      tag: r.clave,
    })
    enviados += res.enviadas
  }

  return NextResponse.json({ recordatorios: aEnviar.length, enviados })
}
