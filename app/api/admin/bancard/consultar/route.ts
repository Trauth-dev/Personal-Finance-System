import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { obtenerAdmin } from "@/lib/admin/auth"
import { normalizarConfirmacion } from "@/lib/bancard/core"
import { aplicarConfirmacion, consultarConfirmacion, getConfigBancard } from "@/lib/bancard/servicio"

export const dynamic = "force-dynamic"

/** Get Single Buy Confirmation manual (solo lectura en Bancard). */
export async function POST(request: Request) {
  const { usuario } = await obtenerAdmin()
  if (!usuario) return NextResponse.json({ error: "no_autorizado" }, { status: 403 })

  const body = (await request.json().catch(() => ({}))) as { shopProcessId?: unknown }
  const spid = Number(body.shopProcessId)
  if (!Number.isSafeInteger(spid) || spid <= 0) return NextResponse.json({ error: "spid_invalido" }, { status: 400 })

  const cfg = getConfigBancard()
  if (!cfg.configurado) return NextResponse.json({ error: "no_configurado" }, { status: 503 })

  const admin = createAdminClient()
  const { data: pago } = await admin
    .from("pagos")
    .select("estado, entorno")
    .eq("shop_process_id", spid)
    .eq("proveedor", "bancard")
    .maybeSingle()
  if (!pago || pago.entorno !== cfg.entorno) return NextResponse.json({ error: "no_encontrado" }, { status: 404 })

  const r = await consultarConfirmacion(cfg, spid, "admin")
  if (r.ok && pago.estado === "pendiente") {
    const conf = normalizarConfirmacion(r.confirmation)
    if (conf) await aplicarConfirmacion(cfg, conf, "consulta")
  }

  return NextResponse.json({
    ok: r.ok,
    claves: r.errores,
    response: r.ok ? (r.confirmation.response ?? null) : null,
    responseCode: r.ok ? (r.confirmation.response_code ?? null) : null,
  })
}
