import { hoyPy } from "@/lib/fecha-py"

export interface VentaCRMBase {
  id: string
  cliente_id: string | null
  descripcion: string | null
  tipo_pago: "contado" | "cuotas"
  monto_total: number
  monto_inicial: number | null
  monto_cuota: number | null
  monto_con_interes: number | null
  num_cuotas: number | null
  frecuencia_dias: number | null
  fecha_venta: string
  fecha_inicio_cuotas: string | null
  estado: "activa" | "completada" | "cancelada" | "en_mora"
}

export interface CuotaDB {
  id: string
  venta_id: string
  numero_cuota: number
  monto_pagado: number | null
  fecha_pago: string | null
  fecha_vencimiento: string | null
  estado: "pagada" | "pendiente" | "vencida" | "parcial"
}

export interface CuotaCalculada {
  ventaId: string
  numero: number
  total: number
  monto: number
  fechaVencimiento: string
  estado: "pagada" | "pendiente" | "vencida"
  fechaPago: string | null
  cuotaId: string | null
}

export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.slice(0, 10).split("-").map(Number)
  const base = new Date(Date.UTC(a, m - 1, d + dias))
  return base.toISOString().slice(0, 10)
}

export function diasEntre(desde: string, hasta: string): number {
  const a = Date.parse(`${desde.slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${hasta.slice(0, 10)}T00:00:00Z`)
  return Math.round((b - a) / 86_400_000)
}

/**
 * Plan de cuotas de una venta CRM. Las cuotas no siempre existen como filas:
 * se generan desde la venta y se combinan con lo guardado (pagos y reprogramaciones).
 */
export function calcularCuotas(venta: VentaCRMBase, cuotasDB: CuotaDB[], hoy: string = hoyPy()): CuotaCalculada[] {
  const propias = cuotasDB.filter((c) => c.venta_id === venta.id)

  if (venta.tipo_pago === "contado") {
    const pagada = venta.estado === "completada" || propias.some((c) => c.estado === "pagada")
    const fecha = venta.fecha_venta.slice(0, 10)
    return [
      {
        ventaId: venta.id,
        numero: 1,
        total: Number(venta.monto_total),
        monto: pagada ? 0 : Number(venta.monto_total),
        fechaVencimiento: fecha,
        estado: pagada ? "pagada" : fecha < hoy ? "vencida" : "pendiente",
        fechaPago: pagada ? fecha : null,
        cuotaId: propias[0]?.id ?? null,
      },
    ]
  }

  const numCuotas = venta.num_cuotas || 1
  const base = Number(venta.monto_con_interes || venta.monto_total) - Number(venta.monto_inicial || 0)
  const montoCuota = Number(venta.monto_cuota) || base / numCuotas
  const inicio = (venta.fecha_inicio_cuotas || venta.fecha_venta).slice(0, 10)
  const frecuencia = venta.frecuencia_dias || 30

  const resultado: CuotaCalculada[] = []
  for (let i = 1; i <= numCuotas; i++) {
    const db = propias.find((c) => c.numero_cuota === i)
    const fechaVencimiento = db?.fecha_vencimiento?.slice(0, 10) || sumarDias(inicio, frecuencia * (i - 1))
    const pagada = db?.estado === "pagada"
    const yaPagado = db?.estado === "parcial" ? Number(db.monto_pagado || 0) : 0
    resultado.push({
      ventaId: venta.id,
      numero: i,
      total: montoCuota,
      monto: pagada ? 0 : Math.max(montoCuota - yaPagado, 0),
      fechaVencimiento,
      estado: pagada ? "pagada" : fechaVencimiento < hoy ? "vencida" : "pendiente",
      fechaPago: db?.fecha_pago ?? null,
      cuotaId: db?.id ?? null,
    })
  }
  return resultado
}

export function formatGs(monto: number) {
  return new Intl.NumberFormat("es-PY", {
    style: "currency",
    currency: "PYG",
    maximumFractionDigits: 0,
  }).format(monto)
}
