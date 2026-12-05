import webpush from "web-push"
import type { SupabaseClient } from "@supabase/supabase-js"

type ClavesVapid = { publicKey: string; privateKey: string }

export type PayloadPush = {
  title: string
  body?: string
  url?: string
  tag?: string
}

const VAPID_SUBJECT = "https://prosperamas.app"
let vapidEnMemoria: ClavesVapid | null = null

/**
 * Las claves VAPID viven en `app_config` (solo service role). Se generan una sola vez
 * en la primera petición y se guardan como un único registro para que el par nunca se mezcle.
 */
export async function obtenerVapid(admin: SupabaseClient): Promise<ClavesVapid> {
  if (vapidEnMemoria) return vapidEnMemoria

  const leer = async () => {
    const { data } = await admin.from("app_config").select("valor").eq("clave", "vapid").maybeSingle()
    if (!data?.valor) return null
    try {
      const claves = JSON.parse(data.valor) as ClavesVapid
      return claves.publicKey && claves.privateKey ? claves : null
    } catch {
      return null
    }
  }

  let claves = await leer()
  if (!claves) {
    const nuevas = webpush.generateVAPIDKeys()
    await admin
      .from("app_config")
      .upsert({ clave: "vapid", valor: JSON.stringify(nuevas) }, { onConflict: "clave", ignoreDuplicates: true })
    claves = await leer()
  }
  if (!claves) throw new Error("No se pudieron obtener las claves VAPID")

  vapidEnMemoria = claves
  return claves
}

export async function enviarPushAUsuario(admin: SupabaseClient, userId: string, payload: PayloadPush) {
  const vapid = await obtenerVapid(admin)
  const { data: suscripciones } = await admin
    .from("push_suscripciones")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId)

  if (!suscripciones?.length) return { enviadas: 0, dispositivos: 0 }

  const cuerpo = JSON.stringify(payload)
  const caducadas: string[] = []
  let enviadas = 0

  await Promise.all(
    suscripciones.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          cuerpo,
          {
            TTL: 60 * 60,
            urgency: "high",
            vapidDetails: { subject: VAPID_SUBJECT, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
          },
        )
        enviadas++
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) caducadas.push(s.id)
        else console.error("Error enviando push:", status ?? error)
      }
    }),
  )

  if (caducadas.length) await admin.from("push_suscripciones").delete().in("id", caducadas)
  return { enviadas, dispositivos: suscripciones.length }
}
