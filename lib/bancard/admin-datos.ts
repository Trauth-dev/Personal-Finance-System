import { createAdminClient } from "@/lib/supabase/admin"

export interface PagoBancardAdmin {
  shopProcessId: number
  estado: string
  monto: number
  entorno: string
  creado: string
  consultaOk: boolean
  rollbackOk: boolean
  ultimaOperacion: { tipo: string; resultado: string; claves: string[]; fecha: string } | null
}

/** Últimos pagos Bancard con el estado de las operaciones de habilitación. */
export async function getPagosBancardAdmin(): Promise<PagoBancardAdmin[]> {
  const admin = createAdminClient()
  const { data: pagos } = await admin
    .from("pagos")
    .select("shop_process_id, estado, monto, entorno, created_at")
    .eq("proveedor", "bancard")
    .order("created_at", { ascending: false })
    .limit(15)
  if (!pagos?.length) return []

  const { data: eventos } = await admin
    .from("pagos_eventos")
    .select("shop_process_id, tipo, resultado, detalle, created_at")
    .in("shop_process_id", pagos.map((p) => p.shop_process_id))
    .in("tipo", ["get_confirmation", "rollback"])
    .order("created_at", { ascending: false })

  return pagos.map((p) => {
    const ev = (eventos ?? []).filter((e) => e.shop_process_id === p.shop_process_id)
    const ultimo = ev[0]
    const claves = (ultimo?.detalle as { claves?: unknown } | null)?.claves
    return {
      shopProcessId: p.shop_process_id,
      estado: p.estado,
      monto: Number(p.monto),
      entorno: p.entorno,
      creado: p.created_at,
      consultaOk: ev.some((e) => e.tipo === "get_confirmation" && e.resultado === "success"),
      rollbackOk: ev.some((e) => e.tipo === "rollback" && e.resultado === "success"),
      ultimaOperacion: ultimo
        ? { tipo: ultimo.tipo, resultado: ultimo.resultado, claves: Array.isArray(claves) ? claves.map(String) : [], fecha: ultimo.created_at }
        : null,
    }
  })
}
