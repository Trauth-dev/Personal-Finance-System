import { createClient } from "@/lib/supabase/client"
import { sumarDias } from "@/lib/crm/cuotas"

export interface NuevaVentaCRM {
  userId: string
  perfilId: string
  perfilEmpresarialId: string | null
  clienteId: string
  productoId: string | null
  precioCosto: number | null
  cantidad: number
  descripcion: string
  montoTotal: number
  tipoPago: "contado" | "cuotas"
  montoInicial: number
  numCuotas: number
  frecuenciaDias: number
  fechaVenta: string
  fechaInicioCuotas: string
}

/** Misma lógica que Cobranzas: venta + plan de cuotas, o ingreso si es al contado. */
export async function crearVentaCRM(v: NuevaVentaCRM) {
  if (!v.clienteId) throw new Error("Elegí un cliente")
  if (!Number.isFinite(v.montoTotal) || v.montoTotal <= 0) throw new Error("Ingresá un monto mayor a cero")
  if (v.tipoPago === "cuotas") {
    if (!Number.isInteger(v.numCuotas) || v.numCuotas < 1 || v.numCuotas > 120) throw new Error("Cuotas entre 1 y 120")
    if (v.montoInicial < 0 || v.montoInicial >= v.montoTotal) throw new Error("La entrega debe ser menor al total")
  }

  const supabase = createClient()
  const esCuotas = v.tipoPago === "cuotas"
  const montoCuota = esCuotas ? (v.montoTotal - v.montoInicial) / v.numCuotas : null

  const { data: venta, error } = await supabase
    .from("crm_ventas")
    .insert({
      user_id: v.userId,
      perfil_id: v.perfilId,
      cliente_id: v.clienteId,
      producto_id: v.productoId,
      cantidad: v.productoId ? v.cantidad : null,
      precio_costo: v.precioCosto,
      descripcion: v.descripcion || "Venta",
      tipo_pago: v.tipoPago,
      monto_total: v.montoTotal,
      monto_inicial: esCuotas ? v.montoInicial : null,
      num_cuotas: esCuotas ? v.numCuotas : null,
      monto_cuota: montoCuota,
      interes_porcentaje: esCuotas ? 0 : null,
      monto_con_interes: esCuotas ? v.montoTotal : null,
      frecuencia_dias: esCuotas ? v.frecuenciaDias : null,
      fecha_venta: v.fechaVenta,
      fecha_inicio_cuotas: esCuotas ? v.fechaInicioCuotas : null,
      estado: esCuotas ? "activa" : "completada",
    })
    .select("id")
    .single()
  if (error) throw new Error(error.message)

  if (esCuotas) {
    const cuotas = Array.from({ length: v.numCuotas }, (_, i) => ({
      user_id: v.userId,
      venta_id: venta.id,
      numero_cuota: i + 1,
      fecha_vencimiento: sumarDias(v.fechaInicioCuotas, v.frecuenciaDias * i),
      estado: "pendiente",
    }))
    const { error: errCuotas } = await supabase.from("crm_pagos_cuotas").insert(cuotas)
    if (errCuotas) {
      await supabase.from("crm_ventas").delete().eq("id", venta.id)
      throw new Error("No se pudieron crear las cuotas. La venta no se guardó, intentá de nuevo.")
    }
  } else if (v.perfilEmpresarialId) {
    await supabase.from("ingresos").insert({
      user_id: v.userId,
      perfil_id: v.perfilEmpresarialId,
      monto: v.montoTotal,
      tipo_ingreso: `Venta CRM: ${v.descripcion || "Contado"}`,
      fecha: v.fechaVenta,
    })
  }

  return venta.id as string
}
