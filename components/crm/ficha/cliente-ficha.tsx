"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft, CalendarPlus, HandCoins, Mail, MapPin, MessageCircle, Phone, ShoppingBag, StickyNote } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import { telefonoWhatsApp } from "@/lib/asesorias/tipos"
import { formatGs } from "@/lib/crm/cuotas"
import { cargarFicha } from "@/lib/crm/ficha"
import { cobrarCuota, horaPy } from "@/lib/crm/hoy"
import type { CuotaCalculada } from "@/lib/crm/cuotas"
import { CobrarDialog } from "@/components/crm/acciones/cobrar-dialog"
import { CitaDialog, NotaDialog, VentaDialog } from "./acciones-ficha"

interface Cliente {
  id: string
  nombre: string
  apellido: string | null
  telefono: string | null
  email: string | null
  ciudad: string | null
  direccion: string | null
  empresa: string | null
  notas: string | null
  clasificacion: string | null
  estado: string | null
  created_at: string
}

interface ClienteFichaProps {
  cliente: Cliente
  userId: string
  perfilId: string
  perfilEmpresarialId: string | null
}

const fechaCorta = (f: string) =>
  new Date(f.length === 10 ? `${f}T12:00:00` : f).toLocaleDateString("es-PY", { day: "numeric", month: "short", year: "numeric" })

const ESTADO_CITA: Record<string, string> = {
  pendiente: "Pendiente",
  confirmado: "Confirmada",
  completado: "Realizada",
  cancelado: "Cancelada",
  reprogramado: "Reprogramada",
}

export function ClienteFicha({ cliente, userId, perfilId, perfilEmpresarialId }: ClienteFichaProps) {
  const { toast } = useToast()
  const { data, error, isLoading, mutate } = useSWR(["crm-ficha", cliente.id], () => cargarFicha(cliente.id, perfilId))
  const [dialogo, setDialogo] = useState<"venta" | "cita" | "nota" | null>(null)
  const [cobro, setCobro] = useState<(CuotaCalculada & { descripcion: string | null }) | null>(null)

  const nombre = [cliente.nombre, cliente.apellido].filter(Boolean).join(" ")
  const wa = telefonoWhatsApp(cliente.telefono)
  const iniciales = nombre
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase()

  const guardado = (mensaje: string) => {
    toast({ title: mensaje })
    mutate()
  }
  const fallo = (mensaje: string) => toast({ title: "No se pudo guardar", description: mensaje, variant: "destructive" })

  const base = { clienteId: cliente.id, clienteNombre: nombre, userId, perfilId, onGuardado: guardado, onError: fallo }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="flex flex-col gap-4 p-4 md:p-6">
          <Link href="/dashboard/crm/clientes" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Clientes
          </Link>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <span
                className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground"
                aria-hidden="true"
              >
                {iniciales}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <h1 className="truncate text-2xl font-bold text-foreground">{nombre}</h1>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {cliente.telefono && (
                    <span className="flex items-center gap-1">
                      <Phone className="size-3.5" aria-hidden="true" />
                      {cliente.telefono}
                    </span>
                  )}
                  {cliente.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="size-3.5" aria-hidden="true" />
                      {cliente.email}
                    </span>
                  )}
                  {(cliente.ciudad || cliente.direccion) && (
                    <span className="flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {[cliente.direccion, cliente.ciudad].filter(Boolean).join(", ")}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {wa && (
                <Button asChild variant="outline" className="h-11">
                  <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-4" />
                    WhatsApp
                  </a>
                </Button>
              )}
              <Button variant="outline" className="h-11" onClick={() => setDialogo("nota")}>
                <StickyNote className="size-4" />
                Nota
              </Button>
              <Button variant="outline" className="h-11" onClick={() => setDialogo("cita")}>
                <CalendarPlus className="size-4" />
                Agendar
              </Button>
              <Button className="h-11" onClick={() => setDialogo("venta")}>
                <ShoppingBag className="size-4" />
                Vender
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-6 p-4 md:p-6">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Resumen titulo="Total comprado" valor={data ? formatGs(data.totalComprado) : null} />
          <Resumen titulo="Debe" valor={data ? formatGs(data.totalPendiente) : null} destacado={!!data?.totalPendiente} />
          <Resumen
            titulo="Próximo cobro"
            valor={data ? (data.proximaCuota ? `${formatGs(data.proximaCuota.monto)} · ${fechaCorta(data.proximaCuota.fechaVencimiento)}` : "Ninguno") : null}
          />
          <Resumen
            titulo="Próxima cita"
            valor={data ? (data.proximaCita ? `${fechaCorta(data.proximaCita.fecha_hora)} ${horaPy(data.proximaCita.fecha_hora)}` : "Ninguna") : null}
          />
        </dl>

        {error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {"No pudimos cargar el historial. "}
            <button className="font-semibold underline" onClick={() => mutate()}>
              Reintentar
            </button>
          </div>
        ) : (
          <Tabs defaultValue="ventas" className="flex flex-col gap-4">
            <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
              <TabsTrigger value="ventas">{`Ventas y cobros${data ? ` (${data.ventas.length + data.comprasEmpresa.length})` : ""}`}</TabsTrigger>
              <TabsTrigger value="citas">{`Citas${data ? ` (${data.citas.length})` : ""}`}</TabsTrigger>
              <TabsTrigger value="notas">{`Notas${data ? ` (${data.notas.length})` : ""}`}</TabsTrigger>
              <TabsTrigger value="datos">Datos</TabsTrigger>
            </TabsList>

            <TabsContent value="ventas" className="flex flex-col gap-3">
              {isLoading && <Cargando />}
              {data && data.ventas.length === 0 && data.comprasEmpresa.length === 0 && (
                <Vacio texto="Todavía no le vendiste nada." accion="Registrar venta" onAccion={() => setDialogo("venta")} />
              )}
              {data?.ventas.map((v) => (
                <article key={v.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-semibold text-foreground">{v.descripcion || "Venta"}</h3>
                      <p className="text-sm text-muted-foreground">
                        {`${fechaCorta(v.fecha_venta)} · ${v.tipo_pago === "cuotas" ? `${v.num_cuotas} cuotas` : "Contado"}`}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="font-semibold text-foreground">{formatGs(Number(v.monto_con_interes || v.monto_total))}</span>
                      <span className={cn("text-sm", v.pendiente > 0 ? "text-destructive" : "text-muted-foreground")}>
                        {v.estado === "cancelada" ? "Cancelada" : v.pendiente > 0 ? `Debe ${formatGs(v.pendiente)}` : "Pagada"}
                      </span>
                    </div>
                  </div>
                  {v.cuotas.length > 0 && v.tipo_pago === "cuotas" && (
                    <ol className="flex flex-wrap gap-2" aria-label="Cuotas">
                      {v.cuotas.map((c) => {
                        const pagada = c.estado === "pagada"
                        return (
                          <li key={c.numero}>
                            <button
                              type="button"
                              disabled={pagada}
                              onClick={() => setCobro({ ...c, descripcion: v.descripcion })}
                              className={cn(
                                "flex flex-col items-start rounded-lg border px-3 py-1.5 text-left text-xs transition-colors",
                                pagada && "border-border bg-muted text-muted-foreground",
                                c.estado === "vencida" && "border-destructive/40 bg-destructive/5 text-destructive hover:bg-destructive/10",
                                c.estado === "pendiente" && "border-border bg-card text-foreground hover:border-primary",
                              )}
                              aria-label={`Cuota ${c.numero}: ${pagada ? "pagada" : `cobrar ${formatGs(c.monto)}`}`}
                            >
                              <span className="font-semibold">{`#${c.numero} ${pagada ? "Pagada" : formatGs(c.monto)}`}</span>
                              <span>{fechaCorta(c.fechaVencimiento)}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </article>
              ))}
              {data && data.comprasEmpresa.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-muted-foreground">Compras en el negocio</h3>
                  <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
                    {data.comprasEmpresa.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                        <span className="text-foreground">{`${c.producto_nombre ?? "Producto"} × ${Number(c.cantidad)}`}</span>
                        <span className="flex flex-col items-end">
                          <span className="font-semibold text-foreground">{formatGs(Number(c.total))}</span>
                          <span className={cn("text-xs", c.estado_pago === "pendiente" ? "text-destructive" : "text-muted-foreground")}>
                            {`${fechaCorta(c.fecha)} · ${c.estado_pago === "pendiente" ? "A crédito" : "Pagado"}`}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </TabsContent>

            <TabsContent value="citas" className="flex flex-col gap-3">
              {isLoading && <Cargando />}
              {data && data.citas.length === 0 && <Vacio texto="No hay citas con este cliente." accion="Agendar cita" onAccion={() => setDialogo("cita")} />}
              {data && data.citas.length > 0 && (
                <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
                  {data.citas.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <span className="flex flex-col">
                        <span className="font-medium text-foreground">{c.titulo || "Cita"}</span>
                        <span className="text-muted-foreground">{`${fechaCorta(c.fecha_hora)} ${horaPy(c.fecha_hora)}${c.lugar ? ` · ${c.lugar}` : ""}`}</span>
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{ESTADO_CITA[c.estado] ?? c.estado}</span>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="notas" className="flex flex-col gap-3">
              {isLoading && <Cargando />}
              {data && data.notas.length === 0 && <Vacio texto="Sin notas todavía." accion="Agregar nota" onAccion={() => setDialogo("nota")} />}
              {data && data.notas.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {data.notas.map((n) => (
                    <li key={n.id} className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3">
                      <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{n.nota}</p>
                      <p className="text-xs text-muted-foreground">
                        {fechaCorta(n.created_at)}
                        {n.recordatorio_fecha && !n.recordatorio_completado ? ` · Recordar el ${fechaCorta(n.recordatorio_fecha)}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="datos">
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-2">
                {[
                  ["Empresa", cliente.empresa],
                  ["Clasificación", cliente.clasificacion],
                  ["Estado", cliente.estado],
                  ["Cliente desde", fechaCorta(cliente.created_at)],
                  ["Notas", cliente.notas],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-0.5">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="whitespace-pre-line text-foreground">{v || "—"}</dd>
                  </div>
                ))}
              </dl>
            </TabsContent>
          </Tabs>
        )}
      </div>

      <VentaDialog {...base} perfilEmpresarialId={perfilEmpresarialId} open={dialogo === "venta"} onOpenChange={(o) => !o && setDialogo(null)} />
      <CitaDialog {...base} open={dialogo === "cita"} onOpenChange={(o) => !o && setDialogo(null)} />
      <NotaDialog {...base} open={dialogo === "nota"} onOpenChange={(o) => !o && setDialogo(null)} />
      <CobrarDialog
        open={!!cobro}
        onOpenChange={(o) => !o && setCobro(null)}
        descripcion={cobro ? `Cuota ${cobro.numero} · ${cobro.descripcion ?? "Venta"}` : ""}
        montoSugerido={cobro?.monto ?? 0}
        onConfirmar={async (monto, notas) => {
          if (!cobro) return
          try {
            await cobrarCuota({
              ventaId: cobro.ventaId,
              numero: cobro.numero,
              monto,
              fechaVencimiento: cobro.fechaVencimiento,
              perfilEmpresarialId,
              notas,
            })
            guardado("Cobro registrado")
          } catch (e) {
            fallo(e instanceof Error ? e.message : "Error")
            throw e
          }
        }}
      />
    </main>
  )
}

function Resumen({ titulo, valor, destacado }: { titulo: string; valor: string | null; destacado?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
      <dt className="text-xs font-medium text-muted-foreground">{titulo}</dt>
      <dd className={cn("text-base font-semibold", destacado ? "text-destructive" : "text-foreground")}>
        {valor ?? <span className="inline-block h-5 w-24 animate-pulse rounded bg-muted" />}
      </dd>
    </div>
  )
}

function Cargando() {
  return <div className="h-24 animate-pulse rounded-xl bg-muted" aria-label="Cargando" />
}

function Vacio({ texto, accion, onAccion }: { texto: string; accion: string; onAccion: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 py-8 text-center">
      <p className="text-sm text-muted-foreground">{texto}</p>
      <Button variant="outline" onClick={onAccion}>
        <HandCoins className="size-4" />
        {accion}
      </Button>
    </div>
  )
}
