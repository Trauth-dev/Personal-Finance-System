import { createClient } from "@/lib/supabase/client"
import { hoyPy } from "@/lib/fecha-py"
import { calcularCuotas, diasEntre, type CuotaDB, type VentaCRMBase } from "@/lib/crm/cuotas"

export type TipoTarea = "cita" | "seguimiento" | "revisita" | "cobro" | "recontacto"

export interface ClienteMini {
  id: string
  nombre: string
  telefono: string | null
}

export interface TareaHoy {
  key: string
  tipo: TipoTarea
  id: string
  titulo: string
  detalle: string | null
  fecha: string
  hora: string | null
  diasAtraso: number
  cliente: ClienteMini | null
  monto?: number
  cuota?: { ventaId: string; numero: number; fechaVencimiento: string; cuotaId: string | null }
}

const ZONA_PY = "America/Asuncion"
const OFFSET_PY = "-03:00"

export function horaPy(ts: string): string {
  return new Intl.DateTimeFormat("es-PY", {
    timeZone: ZONA_PY,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ts))
}

export function timestampPy(fecha: string, hora: string): string {
  return `${fecha}T${hora}:00${OFFSET_PY}`
}

type ClienteRow = { id: string; nombre: string; apellido: string | null; telefono: string | null } | null

function mini(c: ClienteRow): ClienteMini | null {
  if (!c) return null
  return { id: c.id, nombre: [c.nombre, c.apellido].filter(Boolean).join(" "), telefono: c.telefono }
}

const CLIENTE_SEL = "cliente:cliente_id (id, nombre, apellido, telefono)"

const TIPO_SEGUIMIENTO: Record<string, string> = {
  posventa_inmediato: "Posventa",
  mantenimiento: "Mantenimiento",
}

export async function cargarTareasHoy(perfilId: string): Promise<TareaHoy[]> {
  const supabase = createClient()
  const hoy = hoyPy()
  const manana = `${hoy}T23:59:59${OFFSET_PY}`

  const [seg, rev, ag, nc, ventas] = await Promise.all([
    supabase
      .from("crm_seguimientos")
      .select(`id, nota, recordatorio_fecha, tipo_seguimiento, ${CLIENTE_SEL}`)
      .eq("perfil_id", perfilId)
      .eq("recordatorio_completado", false)
      .lte("recordatorio_fecha", hoy)
      .limit(200),
    supabase
      .from("crm_revisitas")
      .select(`id, motivo, notas, fecha_programada, estado, ${CLIENTE_SEL}`)
      .eq("perfil_id", perfilId)
      .in("estado", ["sugerida", "pendiente", "aceptada"])
      .not("fecha_programada", "is", null)
      .lte("fecha_programada", manana)
      .limit(200),
    supabase
      .from("crm_agendamientos")
      .select(`id, titulo, lugar, fecha_hora, tipo, estado, prospecto_nombre, prospecto_telefono, ${CLIENTE_SEL}`)
      .eq("perfil_id", perfilId)
      .in("estado", ["pendiente", "confirmado", "reprogramado"])
      .lte("fecha_hora", manana)
      .limit(200),
    supabase
      .from("crm_no_compras")
      .select(`id, motivo, detalle, fecha_recontacto, ${CLIENTE_SEL}`)
      .eq("perfil_id", perfilId)
      .eq("recontactar", true)
      .lte("fecha_recontacto", hoy)
      .limit(200),
    supabase
      .from("crm_ventas")
      .select(
        `id, cliente_id, descripcion, tipo_pago, monto_total, monto_inicial, monto_cuota, monto_con_interes, num_cuotas, frecuencia_dias, fecha_venta, fecha_inicio_cuotas, estado, ${CLIENTE_SEL}`,
      )
      .eq("perfil_id", perfilId)
      .in("estado", ["activa", "en_mora"])
      .limit(300),
  ])

  const error = seg.error || rev.error || ag.error || nc.error || ventas.error
  if (error) throw new Error(error.message)

  const ventasRows = (ventas.data ?? []) as unknown as (VentaCRMBase & { cliente: ClienteRow })[]
  let cuotasDB: CuotaDB[] = []
  if (ventasRows.length) {
    const { data, error: errCuotas } = await supabase
      .from("crm_pagos_cuotas")
      .select("id, venta_id, numero_cuota, monto_pagado, fecha_pago, fecha_vencimiento, estado")
      .in("venta_id", ventasRows.map((v) => v.id))
    if (errCuotas) throw new Error(errCuotas.message)
    cuotasDB = (data ?? []) as CuotaDB[]
  }

  const tareas: TareaHoy[] = []

  for (const s of (seg.data ?? []) as any[]) {
    tareas.push({
      key: `seguimiento-${s.id}`,
      tipo: "seguimiento",
      id: s.id,
      titulo: TIPO_SEGUIMIENTO[s.tipo_seguimiento] ? `Seguimiento · ${TIPO_SEGUIMIENTO[s.tipo_seguimiento]}` : "Seguimiento",
      detalle: s.nota || null,
      fecha: s.recordatorio_fecha,
      hora: null,
      diasAtraso: diasEntre(s.recordatorio_fecha, hoy),
      cliente: mini(s.cliente),
    })
  }

  for (const r of (rev.data ?? []) as any[]) {
    const fecha = hoyPy(new Date(r.fecha_programada))
    tareas.push({
      key: `revisita-${r.id}`,
      tipo: "revisita",
      id: r.id,
      titulo: "Revisita",
      detalle: r.motivo || r.notas || null,
      fecha,
      hora: horaPy(r.fecha_programada),
      diasAtraso: diasEntre(fecha, hoy),
      cliente: mini(r.cliente),
    })
  }

  for (const a of (ag.data ?? []) as any[]) {
    const fecha = hoyPy(new Date(a.fecha_hora))
    const cliente =
      mini(a.cliente) ??
      (a.prospecto_nombre ? { id: "", nombre: a.prospecto_nombre, telefono: a.prospecto_telefono } : null)
    tareas.push({
      key: `cita-${a.id}`,
      tipo: "cita",
      id: a.id,
      titulo: a.titulo || "Cita",
      detalle: a.lugar || null,
      fecha,
      hora: horaPy(a.fecha_hora),
      diasAtraso: diasEntre(fecha, hoy),
      cliente,
    })
  }

  for (const n of (nc.data ?? []) as any[]) {
    tareas.push({
      key: `recontacto-${n.id}`,
      tipo: "recontacto",
      id: n.id,
      titulo: "Volver a contactar",
      detalle: n.detalle || null,
      fecha: n.fecha_recontacto,
      hora: null,
      diasAtraso: diasEntre(n.fecha_recontacto, hoy),
      cliente: mini(n.cliente),
    })
  }

  for (const v of ventasRows) {
    for (const c of calcularCuotas(v, cuotasDB, hoy)) {
      if (c.estado === "pagada" || c.fechaVencimiento > hoy || c.monto <= 0) continue
      tareas.push({
        key: `cobro-${v.id}-${c.numero}`,
        tipo: "cobro",
        id: v.id,
        titulo: v.tipo_pago === "cuotas" ? `Cobrar cuota ${c.numero} de ${v.num_cuotas ?? 1}` : "Cobrar venta",
        detalle: v.descripcion || null,
        fecha: c.fechaVencimiento,
        hora: null,
        diasAtraso: diasEntre(c.fechaVencimiento, hoy),
        cliente: mini(v.cliente),
        monto: c.monto,
        cuota: { ventaId: v.id, numero: c.numero, fechaVencimiento: c.fechaVencimiento, cuotaId: c.cuotaId },
      })
    }
  }

  return tareas.sort((a, b) => {
    if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1
    return (a.hora ?? "99:99").localeCompare(b.hora ?? "99:99")
  })
}

async function verificar(promesa: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await promesa
  if (error) throw new Error(error.message)
}

/** Marca la tarea como hecha en su tabla de origen. */
export async function completarTarea(t: TareaHoy) {
  const supabase = createClient()
  switch (t.tipo) {
    case "seguimiento":
      return verificar(supabase.from("crm_seguimientos").update({ recordatorio_completado: true }).eq("id", t.id))
    case "revisita":
      return verificar(
        supabase
          .from("crm_revisitas")
          .update({ estado: "realizada", fecha_realizada: new Date().toISOString() })
          .eq("id", t.id),
      )
    case "cita":
      return verificar(supabase.from("crm_agendamientos").update({ estado: "completado" }).eq("id", t.id))
    case "recontacto":
      return verificar(supabase.from("crm_no_compras").update({ recontactar: false }).eq("id", t.id))
    case "cobro":
      throw new Error("Los cobros se registran con el monto recibido")
  }
}

/** Descarta la tarea sin marcarla como realizada. */
export async function descartarTarea(t: TareaHoy) {
  const supabase = createClient()
  switch (t.tipo) {
    case "revisita":
      return verificar(supabase.from("crm_revisitas").update({ estado: "cancelada" }).eq("id", t.id))
    case "cita":
      return verificar(supabase.from("crm_agendamientos").update({ estado: "cancelado" }).eq("id", t.id))
    default:
      return completarTarea(t)
  }
}

export async function reprogramarTarea(t: TareaHoy, fecha: string, userId: string) {
  const supabase = createClient()
  switch (t.tipo) {
    case "seguimiento":
      return verificar(supabase.from("crm_seguimientos").update({ recordatorio_fecha: fecha }).eq("id", t.id))
    case "recontacto":
      return verificar(supabase.from("crm_no_compras").update({ fecha_recontacto: fecha }).eq("id", t.id))
    case "revisita":
      return verificar(
        supabase
          .from("crm_revisitas")
          .update({ fecha_programada: timestampPy(fecha, t.hora ?? "09:00") })
          .eq("id", t.id),
      )
    case "cita":
      return verificar(
        supabase
          .from("crm_agendamientos")
          .update({ fecha_hora: timestampPy(fecha, t.hora ?? "09:00"), estado: "reprogramado" })
          .eq("id", t.id),
      )
    case "cobro":
      if (!t.cuota) throw new Error("Cuota no encontrada")
      return reprogramarCuota(t.cuota.ventaId, t.cuota.numero, t.cuota.cuotaId, fecha, userId)
  }
}

export async function reprogramarCuota(
  ventaId: string,
  numero: number,
  cuotaId: string | null,
  fecha: string,
  userId: string,
) {
  const supabase = createClient()
  if (cuotaId) {
    return verificar(supabase.from("crm_pagos_cuotas").update({ fecha_vencimiento: fecha }).eq("id", cuotaId))
  }
  return verificar(
    supabase.from("crm_pagos_cuotas").insert({
      user_id: userId,
      venta_id: ventaId,
      numero_cuota: numero,
      fecha_vencimiento: fecha,
      estado: "pendiente",
    }),
  )
}

export async function cobrarCuota(params: {
  ventaId: string
  numero: number
  monto: number
  fechaVencimiento: string
  perfilEmpresarialId: string | null
  notas?: string | null
}) {
  if (!Number.isFinite(params.monto) || params.monto <= 0) throw new Error("Ingresá un monto mayor a cero")
  const { error } = await createClient().rpc("crm_registrar_pago_cuota", {
    p_venta_id: params.ventaId,
    p_numero_cuota: params.numero,
    p_monto: params.monto,
    p_fecha_pago: hoyPy(),
    p_fecha_vencimiento: params.fechaVencimiento,
    p_notas: params.notas || null,
    p_perfil_ingreso_id: params.perfilEmpresarialId,
  })
  if (error) throw new Error(error.message)
}
