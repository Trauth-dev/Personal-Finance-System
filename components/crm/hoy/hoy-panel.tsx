"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { CheckCircle2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import { formatGs } from "@/lib/crm/cuotas"
import {
  cargarTareasHoy,
  cobrarCuota,
  completarTarea,
  descartarTarea,
  reprogramarTarea,
  type TareaHoy,
  type TipoTarea,
} from "@/lib/crm/hoy"
import { TareaItem, TIPOS_TAREA } from "./tarea-item"
import { ReprogramarDialog } from "@/components/crm/acciones/reprogramar-dialog"
import { CobrarDialog } from "@/components/crm/acciones/cobrar-dialog"

interface HoyPanelProps {
  perfilId: string
  perfilEmpresarialId: string | null
  userId: string
}

const FILTROS: (TipoTarea | "todo")[] = ["todo", "cita", "seguimiento", "revisita", "cobro", "recontacto"]

export function HoyPanel({ perfilId, perfilEmpresarialId, userId }: HoyPanelProps) {
  const { toast } = useToast()
  const { data, error, isLoading, mutate } = useSWR(["crm-hoy", perfilId], () => cargarTareasHoy(perfilId))
  const [filtro, setFiltro] = useState<TipoTarea | "todo">("todo")
  const [reprogramar, setReprogramar] = useState<TareaHoy | null>(null)
  const [cobrar, setCobrar] = useState<TareaHoy | null>(null)

  const tareas = data ?? []
  const conteo = useMemo(() => {
    const c: Record<string, number> = { todo: tareas.length }
    for (const t of tareas) c[t.tipo] = (c[t.tipo] ?? 0) + 1
    return c
  }, [tareas])
  const visibles = filtro === "todo" ? tareas : tareas.filter((t) => t.tipo === filtro)
  const porCobrar = tareas.reduce((s, t) => s + (t.monto ?? 0), 0)
  const atrasadas = tareas.filter((t) => t.diasAtraso > 0).length

  const ejecutar = async (tarea: TareaHoy, accion: () => Promise<unknown>, mensaje: string) => {
    try {
      await mutate(
        async (actual) => {
          await accion()
          return (actual ?? []).filter((t) => t.key !== tarea.key)
        },
        { optimisticData: (actual) => (actual ?? []).filter((t) => t.key !== tarea.key), rollbackOnError: true, revalidate: true },
      )
      toast({ title: mensaje })
    } catch (e) {
      toast({ title: "No se pudo guardar", description: e instanceof Error ? e.message : undefined, variant: "destructive" })
      throw e
    }
  }

  return (
    <section aria-labelledby="hoy-titulo" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="hoy-titulo" className="text-2xl font-bold text-foreground text-balance">
            Para hacer hoy
          </h2>
          <p className="text-sm text-muted-foreground">
            {isLoading
              ? "Cargando tus pendientes..."
              : tareas.length === 0
                ? "No tenés pendientes."
                : `${tareas.length} pendientes${atrasadas ? `, ${atrasadas} atrasados` : ""}${porCobrar ? ` · ${formatGs(porCobrar)} por cobrar` : ""}`}
          </p>
        </div>
      </div>

      <div role="tablist" aria-label="Filtrar pendientes" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTROS.map((f) => {
          const activo = filtro === f
          const n = conteo[f] ?? 0
          if (f !== "todo" && n === 0) return null
          return (
            <button
              key={f}
              role="tab"
              aria-selected={activo}
              onClick={() => setFiltro(f)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                activo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
              )}
            >
              {f === "todo" ? "Todo" : TIPOS_TAREA[f].label}
              <span className={cn("text-xs", activo ? "opacity-80" : "text-muted-foreground")}>{n}</span>
            </button>
          )
        })}
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {"No pudimos cargar tus pendientes. "}
          <button className="font-semibold underline" onClick={() => mutate()}>
            Reintentar
          </button>
        </div>
      ) : isLoading ? (
        <ul className="flex flex-col gap-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </ul>
      ) : visibles.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <CheckCircle2 className="size-8 text-primary" aria-hidden="true" />
          <p className="font-semibold text-foreground">Estás al día</p>
          <p className="text-sm text-muted-foreground">Cuando tengas citas, seguimientos o cobros para hoy van a aparecer acá.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibles.map((t) => (
            <TareaItem
              key={t.key}
              tarea={t}
              onHecho={() => ejecutar(t, () => completarTarea(t), "Marcado como hecho").catch(() => {})}
              onDescartar={() => ejecutar(t, () => descartarTarea(t), "Descartado").catch(() => {})}
              onReprogramar={() => setReprogramar(t)}
              onCobrar={() => setCobrar(t)}
            />
          ))}
        </ul>
      )}

      <ReprogramarDialog
        open={!!reprogramar}
        onOpenChange={(o) => !o && setReprogramar(null)}
        titulo={reprogramar ? `${reprogramar.titulo}${reprogramar.cliente ? ` · ${reprogramar.cliente.nombre}` : ""}` : ""}
        onConfirmar={async (fecha) => {
          if (!reprogramar) return
          const t = reprogramar
          await ejecutar(t, () => reprogramarTarea(t, fecha, userId), "Reprogramado")
        }}
      />

      <CobrarDialog
        open={!!cobrar}
        onOpenChange={(o) => !o && setCobrar(null)}
        descripcion={cobrar ? `${cobrar.titulo}${cobrar.cliente ? ` · ${cobrar.cliente.nombre}` : ""}` : ""}
        montoSugerido={cobrar?.monto ?? 0}
        onConfirmar={async (monto, notas) => {
          if (!cobrar?.cuota) return
          const t = cobrar
          await ejecutar(
            t,
            () =>
              cobrarCuota({
                ventaId: t.cuota!.ventaId,
                numero: t.cuota!.numero,
                monto,
                fechaVencimiento: t.cuota!.fechaVencimiento,
                perfilEmpresarialId,
                notas,
              }),
            "Cobro registrado",
          )
        }}
      />
    </section>
  )
}
