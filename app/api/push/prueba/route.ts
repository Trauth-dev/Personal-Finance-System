import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { enviarPushAUsuario } from "@/lib/push/servidor"

export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 })

  const resultado = await enviarPushAUsuario(createAdminClient(), user.id, {
    title: "Recordatorios activados",
    body: "Así te van a llegar los avisos de tus tareas en Prospera+.",
    url: "/dashboard/personal/metas",
    tag: "prueba",
  })

  return NextResponse.json(resultado)
}
