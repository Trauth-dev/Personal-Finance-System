"use client"

import Link from "next/link"
import { CalendarClock, Check, Clock, HandCoins, MessageCircle, Phone, RefreshCw, UserRoundCheck, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { telefonoWhatsApp } from "@/lib/asesorias/tipos"
import { formatGs } from "@/lib/crm/cuotas"
import type { TareaHoy, TipoTarea } from "@/lib/crm/hoy"

export const TIPOS_TAREA: Record<TipoTarea, { label: string; icono: typeof Clock }> = {
  cita: { label: "Citas", icono: CalendarClock },
  seguimiento: { label: "Seguimientos", icono: Clock },
  revisita: { label: "Revisitas", icono: UserRoundCheck },
  cobro: { label: "Cobros", icono: HandCoins },
  recontacto: { label: "Recontactar", icono: RefreshCw },
}

function textoAtraso(dias: number) {
  if (dias <= 0) return "Hoy"
  if (dias === 1) return "Venció ayer"
  return `Venció hace ${dias} días`
}

interface TareaItemProps {
  tarea: TareaHoy
  onHecho: () => void
  onCobrar: () => void
  onReprogramar: () => void
  onDescartar: () => void
}

export function TareaItem({ tarea, onHecho, onCobrar, onReprogramar, onDescartar }: TareaItemProps) {
  const { icono: Icono } = TIPOS_TAREA[tarea.tipo]
  const wa = telefonoWhatsApp(tarea.cliente?.telefono)
  const atrasada = tarea.diasAtraso > 0

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            tarea.tipo === "cobro" ? "bg-primary/10 text-primary" : "bg-secondary text-secondary-foreground",
          )}
          aria-hidden="true"
        >
          <Icono className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {tarea.cliente?.id ? (
              <Link
                href={`/dashboard/crm/clientes/${tarea.cliente.id}`}
                className="truncate font-semibold text-foreground underline-offset-2 hover:underline"
              >
                {tarea.cliente.nombre}
              </Link>
            ) : (
              <span className="truncate font-semibold text-foreground">{tarea.cliente?.nombre ?? "Sin cliente"}</span>
            )}
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium",
                atrasada ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
              )}
            >
              {tarea.hora && !atrasada ? `Hoy ${tarea.hora}` : textoAtraso(tarea.diasAtraso)}
            </span>
          </div>
          <p className="text-sm text-foreground">
            {tarea.titulo}
            {tarea.monto ? <span className="font-semibold">{` · ${formatGs(tarea.monto)}`}</span> : null}
          </p>
          {tarea.detalle && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{tarea.detalle}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {wa && (
          <Button asChild variant="outline" size="sm" className="h-9">
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-4" />
              <span>WhatsApp</span>
            </a>
          </Button>
        )}
        {tarea.cliente?.telefono && (
          <Button asChild variant="outline" size="icon" className="size-9">
            <a href={`tel:${tarea.cliente.telefono}`} aria-label={`Llamar a ${tarea.cliente.nombre}`}>
              <Phone className="size-4" />
            </a>
          </Button>
        )}
        <Button variant="outline" size="sm" className="h-9" onClick={onReprogramar}>
          <CalendarClock className="size-4" />
          <span>Mover</span>
        </Button>
        {tarea.tipo === "cobro" ? (
          <Button size="sm" className="h-9" onClick={onCobrar}>
            <HandCoins className="size-4" />
            <span>Cobrar</span>
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="size-9 text-muted-foreground"
              onClick={onDescartar}
              aria-label="Descartar"
              title="Descartar"
            >
              <X className="size-4" />
            </Button>
            <Button size="sm" className="h-9" onClick={onHecho}>
              <Check className="size-4" />
              <span>Hecho</span>
            </Button>
          </>
        )}
      </div>
    </li>
  )
}
