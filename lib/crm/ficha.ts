import { createClient } from "@/lib/supabase/client"
import { hoyPy } from "@/lib/fecha-py"
import { calcularCuotas, type CuotaCalculada, type CuotaDB, type VentaCRMBase } from "@/lib/crm/cuotas"

export interface VentaFicha extends VentaCRMBase {
  cuotas: CuotaCalculada[]
  pagado: number
  pendiente: number
}

export interface CitaFicha {
  id: string
  titulo: string | null
  fecha_hora: string
  lugar: string | null
  estado: string
}

export interface NotaFicha {
  id: string
  nota: string | null
  recordatorio_fecha: string | null
  recordatorio_completado: boolean
  created_at: string
}

export interface CompraEmpresarial {
  id: string
  producto_nombre: string | null
  cantidad: number
  total: number
  fecha: string
  estado_pago: string | null
}

export interface DatosFicha {
  ventas: VentaFicha[]
  citas: CitaFicha[]
  notas: NotaFicha[]
  comprasEmpresa: CompraEmpresarial[]
  totalComprado: number
  totalPendiente: number
  proximaCita: CitaFicha | null
  proximaCuota: (CuotaCalculada & { descripcion: string | null }) | null
}

export async function cargarFicha(clienteId: string, perfilId: string): Promise<DatosFicha> {
  const supabase = createClient()
  const [ventas, citas, notas, compras] = await Promise.all([
    supabase
      .from("crm_ventas")
      .select(
        "id, cliente_id, descripcion, tipo_pago, monto_total, monto_inicial, monto_cuota, monto_con_interes, num_cuotas, frecuencia_dias, fecha_venta, fecha_inicio_cuotas, estado",
      )
      .eq("cliente_id", clienteId)
      .eq("perfil_id", perfilId)
      .order("fecha_venta", { ascending: false }),
    supabase
      .from("crm_agendamientos")
      .select("id, titulo, fecha_hora, lugar, estado")
      .eq("cliente_id", clienteId)
      .eq("perfil_id", perfilId)
      .order("fecha_hora", { ascending: false })
      .limit(50),
    supabase
      .from("crm_seguimientos")
      .select("id, nota, recordatorio_fecha, recordatorio_completado, created_at")
      .eq("cliente_id", clienteId)
      .eq("perfil_id", perfilId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("ventas")
      .select("id, producto_nombre, cantidad, total, fecha, estado_pago")
      .eq("cliente_id", clienteId)
      .order("fecha", { ascending: false })
      .limit(50),
  ])
  const error = ventas.error || citas.error || notas.error || compras.error
  if (error) throw new Error(error.message)

  const ventasRows = (ventas.data ?? []) as VentaCRMBase[]
  let cuotasDB: CuotaDB[] = []
  if (ventasRows.length) {
    const { data, error: e } = await supabase
      .from("crm_pagos_cuotas")
      .select("id, venta_id, numero_cuota, monto_pagado, fecha_pago, fecha_vencimiento, estado")
      .in("venta_id", ventasRows.map((v) => v.id))
    if (e) throw new Error(e.message)
    cuotasDB = (data ?? []) as CuotaDB[]
  }

  const hoy = hoyPy()
  const ventasFicha: VentaFicha[] = ventasRows.map((v) => {
    const cuotas = v.estado === "cancelada" ? [] : calcularCuotas(v, cuotasDB, hoy)
    const pendiente = cuotas.reduce((s, c) => s + c.monto, 0)
    const total = Number(v.monto_con_interes || v.monto_total)
    return { ...v, cuotas, pendiente, pagado: Math.max(total - pendiente, 0) }
  })

  const comprasEmpresa = (compras.data ?? []) as CompraEmpresarial[]
  const activas = ventasFicha.filter((v) => v.estado !== "cancelada")
  const totalComprado =
    activas.reduce((s, v) => s + Number(v.monto_total), 0) + comprasEmpresa.reduce((s, c) => s + Number(c.total), 0)
  const totalPendiente =
    activas.reduce((s, v) => s + v.pendiente, 0) +
    comprasEmpresa.filter((c) => c.estado_pago === "pendiente").reduce((s, c) => s + Number(c.total), 0)

  const ahora = Date.now()
  const citasRows = (citas.data ?? []) as CitaFicha[]
  const proximaCita =
    [...citasRows]
      .filter((c) => ["pendiente", "confirmado", "reprogramado"].includes(c.estado) && Date.parse(c.fecha_hora) >= ahora)
      .sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora))[0] ?? null

  const proximaCuota =
    activas
      .flatMap((v) => v.cuotas.filter((c) => c.estado !== "pagada").map((c) => ({ ...c, descripcion: v.descripcion })))
      .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento))[0] ?? null

  return {
    ventas: ventasFicha,
    citas: citasRows,
    notas: (notas.data ?? []) as NotaFicha[],
    comprasEmpresa,
    totalComprado,
    totalPendiente,
    proximaCita,
    proximaCuota,
  }
}
