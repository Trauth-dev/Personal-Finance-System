import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

const esEndpointValido = (valor: unknown): valor is string => {
  if (typeof valor !== "string" || valor.length > 2048) return false
  try {
    return new URL(valor).protocol === "https:"
  } catch {
    return false
  }
}

const esClaveValida = (valor: unknown): valor is string =>
  typeof valor === "string" && valor.length > 0 && valor.length <= 256 && /^[A-Za-z0-9_\-=+/]+$/.test(valor)

async function usuarioActual() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

export async function POST(request: Request) {
  const user = await usuarioActual()
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 })

  const body = (await request.json().catch(() => null)) as {
    endpoint?: unknown
    keys?: { p256dh?: unknown; auth?: unknown }
  } | null

  if (!body || !esEndpointValido(body.endpoint) || !esClaveValida(body.keys?.p256dh) || !esClaveValida(body.keys?.auth)) {
    return NextResponse.json({ error: "Suscripción inválida" }, { status: 400 })
  }

  // Un mismo navegador puede pasar a otra cuenta: el endpoint se reasigna al usuario con sesión.
  const { error } = await createAdminClient()
    .from("push_suscripciones")
    .upsert(
      {
        user_id: user.id,
        endpoint: body.endpoint,
        p256dh: body.keys!.p256dh as string,
        auth: body.keys!.auth as string,
        user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    )

  if (error) {
    console.error("Error guardando suscripción push:", error)
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const user = await usuarioActual()
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null
  if (!body || !esEndpointValido(body.endpoint)) {
    return NextResponse.json({ error: "Endpoint inválido" }, { status: 400 })
  }

  await createAdminClient()
    .from("push_suscripciones")
    .delete()
    .eq("endpoint", body.endpoint)
    .eq("user_id", user.id)

  return NextResponse.json({ ok: true })
}
