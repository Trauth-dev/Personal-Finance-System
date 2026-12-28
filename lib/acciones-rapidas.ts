export type TipoPerfil = "personal" | "empresarial" | "crm"

export interface AccionRapida {
  label: string
  href: string
}

export const ACCIONES_RAPIDAS: Record<TipoPerfil, AccionRapida[]> = {
  personal: [
    { label: "Cargar ingreso o gasto", href: "/dashboard/carga" },
    { label: "Nueva caja de ahorro", href: "/dashboard/personal/cajas-ahorro" },
    { label: "Nueva deuda", href: "/dashboard/personal/deudas" },
  ],
  empresarial: [
    { label: "Venta rápida", href: "/dashboard/empresarial/venta-rapida" },
    { label: "Nueva compra", href: "/dashboard/empresarial/compras?nueva=1" },
    { label: "Nuevo producto", href: "/dashboard/empresarial/inventario?nueva=1" },
  ],
  crm: [
    { label: "Nuevo cliente", href: "/dashboard/crm/clientes?nueva=1" },
    { label: "Ver tareas de hoy", href: "/dashboard/crm" },
    { label: "Nueva cita", href: "/dashboard/crm/agendamientos" },
  ],
}

export const PANTALLAS: Record<TipoPerfil, AccionRapida[]> = {
  personal: [
    { label: "Dashboard principal", href: "/dashboard/personal" },
    { label: "Carga de ingreso y egreso", href: "/dashboard/carga" },
    { label: "Presupuesto mensual", href: "/dashboard/personal/presupuesto" },
    { label: "Patrimonio neto", href: "/dashboard/personal/patrimonio" },
    { label: "Cajas de ahorro", href: "/dashboard/personal/cajas-ahorro" },
    { label: "Deudas", href: "/dashboard/personal/deudas" },
    { label: "Historial de cargas", href: "/dashboard/personal/historial" },
    { label: "Flujo de caja", href: "/dashboard/personal/flujo" },
    { label: "Metas", href: "/dashboard/personal/metas" },
  ],
  empresarial: [
    { label: "Resumen empresarial", href: "/dashboard/empresarial" },
    { label: "Venta rápida", href: "/dashboard/empresarial/venta-rapida" },
    { label: "Ventas", href: "/dashboard/empresarial/ventas" },
    { label: "Compras", href: "/dashboard/empresarial/compras" },
    { label: "Proveedores", href: "/dashboard/empresarial/proveedores" },
    { label: "Productos", href: "/dashboard/empresarial/inventario" },
    { label: "Materias primas", href: "/dashboard/empresarial/materias-primas" },
    { label: "Cuentas por cobrar / pagar", href: "/dashboard/empresarial/cuentas" },
    { label: "Flujo de caja", href: "/dashboard/empresarial/flujo" },
    { label: "Reportes", href: "/dashboard/empresarial/reportes" },
  ],
  crm: [
    { label: "Hoy", href: "/dashboard/crm" },
    { label: "Clientes", href: "/dashboard/crm/clientes" },
    { label: "Pipeline", href: "/dashboard/crm/pipeline" },
    { label: "Agendamientos", href: "/dashboard/crm/agendamientos" },
    { label: "Cobranzas", href: "/dashboard/crm/cobranzas" },
    { label: "Seguimientos", href: "/dashboard/crm/seguimientos" },
    { label: "Re-visitas", href: "/dashboard/crm/revisitas" },
    { label: "No compras", href: "/dashboard/crm/no-compras" },
    { label: "Historial", href: "/dashboard/crm/historial" },
  ],
}

/** Escapa comodines de ILIKE para que la búsqueda sea literal. */
export function patronBusqueda(texto: string) {
  return `%${texto.replace(/[\\%_,()]/g, (c) => `\\${c}`)}%`
}
