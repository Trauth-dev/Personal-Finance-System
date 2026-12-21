"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, CheckCheck, Pencil, X, MessageCircle, Monitor, MapPin, Mail, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { partesLocales } from "@/lib/asesorias/tiempo"
import { ESTADO_LABEL, type ReservaDB, type Resultado } from "@/lib/asesorias/tipos"
import { cancelarReserva, completarReserva, confirmarReserva, editarReserva } from "@/app/asesorias/actions"
import { ESTADO_ESTILO, enlaceWhatsApp, fmtDia, fmtGs } from "./formato"

export function ReservaFila({
  reserva,
  profesionalNombre,
  mostrarProfesional,
}: {
  reserva: ReservaDB
  profesionalNombre: string
  mostrarProfesional: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)
  const [editando, setEditando] = useState(false)
  const [cancelando, setCancelando] = useState(false)

  const { fecha, hora } = partesLocales(reserva.fecha_hora)
  const whatsapp = enlaceWhatsApp(reserva, profesionalNombre)
  const yaPaso = new Date(reserva.fecha_hora).getTime() < Date.now()
  const activa = reserva.estado === "pendiente" || reserva.estado === "confirmada"

  const ejecutar = (accion: () => Promise<Resultado>, alTerminar?: () => void) => {
    setAviso(null)
    startTransition(async () => {
      const r = await accion()
      setAviso(r.ok ? { ok: true, texto: r.mensaje } : { ok: false, texto: r.error })
      if (r.ok) {
        alTerminar?.()
        router.refresh()
      }
    })
  }

  return (
    <li className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between">
      <div className="flex min-w-0 gap-4">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-md border border-border bg-muted/40 py-1.5 text-center">
          <span className="text-xs uppercase text-muted-foreground">{fmtDia(fecha).split(" ")[0]}</span>
          <span className="text-lg font-semibold leading-tight text-foreground">{fecha.slice(8)}</span>
          <span className="font-mono text-xs text-foreground">{hora}</span>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-foreground">{reserva.cliente_nombre}</p>
            <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", ESTADO_ESTILO[reserva.estado])}>
              {ESTADO_LABEL[reserva.estado]}
            </span>
            {reserva.primera_sesion && (
              <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                Primera sesión
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {mostrarProfesional && <span className="font-medium text-foreground">{profesionalNombre} · </span>}
            {reserva.servicio ?? reserva.area}
            {reserva.temas.length > 0 && ` · ${reserva.temas.join(", ")}`}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              {reserva.modalidad === "online" ? <Monitor className="size-3.5" aria-hidden="true" /> : <MapPin className="size-3.5" aria-hidden="true" />}
              {reserva.modalidad === "online" ? "Online" : "Presencial"} · {reserva.duracion_min} min
            </span>
            {reserva.cliente_email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="size-3.5" aria-hidden="true" />
                {reserva.cliente_email}
              </span>
            )}
            {reserva.cliente_telefono && (
              <span className="inline-flex items-center gap-1">
                <Phone className="size-3.5" aria-hidden="true" />
                {reserva.cliente_telefono}
              </span>
            )}
          </div>
          {reserva.notas_cliente && (
            <p className="text-sm leading-relaxed text-foreground">
              <span className="text-muted-foreground">Cliente: </span>
              {reserva.notas_cliente}
            </p>
          )}
          {reserva.notas_profesional && (
            <p className="text-sm leading-relaxed text-foreground">
              <span className="text-muted-foreground">Nota interna: </span>
              {reserva.notas_profesional}
            </p>
          )}
          {reserva.estado === "cancelada" && reserva.motivo_cancelacion && (
            <p className="text-sm text-destructive">
              Cancelada{reserva.cancelada_por ? ` por ${reserva.cancelada_por}` : ""}: {reserva.motivo_cancelacion}
            </p>
          )}
          {aviso && (
            <p role={aviso.ok ? "status" : "alert"} className={cn("text-sm", aviso.ok ? "text-emerald-700" : "text-destructive")}>
              {aviso.texto}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 md:items-end">
        <p className="font-mono text-base font-semibold text-foreground">{fmtGs(reserva.precio)}</p>
        <div className="flex flex-wrap gap-2 md:justify-end">
          {whatsapp ? (
            <Button asChild size="sm" className="bg-[#1f8f4e] text-primary-foreground hover:bg-[#1a7a43]">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="size-4" aria-hidden="true" />
                WhatsApp
              </a>
            </Button>
          ) : (
            <span className="self-center text-xs text-muted-foreground">Sin teléfono</span>
          )}
          {reserva.estado === "pendiente" && (
            <Button size="sm" disabled={pending} onClick={() => ejecutar(() => confirmarReserva(reserva.id))}>
              <Check className="size-4" aria-hidden="true" />
              Confirmar
            </Button>
          )}
          {reserva.estado === "confirmada" && yaPaso && (
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => ejecutar(() => completarReserva(reserva.id))}>
              <CheckCheck className="size-4" aria-hidden="true" />
              Realizada
            </Button>
          )}
          {reserva.estado !== "cancelada" && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setEditando(true)}>
              <Pencil className="size-4" aria-hidden="true" />
              Editar
            </Button>
          )}
          {activa && (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => setCancelando(true)}
              className="text-destructive hover:text-destructive"
            >
              <X className="size-4" aria-hidden="true" />
              Cancelar
            </Button>
          )}
        </div>
      </div>

      <EditarDialog
        open={editando}
        onOpenChange={setEditando}
        reserva={reserva}
        fecha={fecha}
        hora={hora}
        pending={pending}
        onGuardar={(cambios) => ejecutar(() => editarReserva(reserva.id, cambios), () => setEditando(false))}
      />
      <CancelarDialog
        open={cancelando}
        onOpenChange={setCancelando}
        cliente={reserva.cliente_nombre}
        pending={pending}
        onCancelar={(motivo) => ejecutar(() => cancelarReserva(reserva.id, motivo), () => setCancelando(false))}
      />
    </li>
  )
}

function EditarDialog({
  open,
  onOpenChange,
  reserva,
  fecha,
  hora,
  pending,
  onGuardar,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  reserva: ReservaDB
  fecha: string
  hora: string
  pending: boolean
  onGuardar: (c: { precio: number; fecha: string; hora: string; modalidad: "online" | "presencial"; notas: string }) => void
}) {
  const [precio, setPrecio] = useState(String(reserva.precio))
  const [nuevaFecha, setNuevaFecha] = useState(fecha)
  const [nuevaHora, setNuevaHora] = useState(hora)
  const [modalidad, setModalidad] = useState(reserva.modalidad)
  const [notas, setNotas] = useState(reserva.notas_profesional ?? "")
  const bloqueaFecha = reserva.estado === "completada"
  const id = reserva.id.slice(0, 8)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar reserva</DialogTitle>
          <DialogDescription>{reserva.cliente_nombre}. El monto es lo que se le cobra al cliente.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            onGuardar({ precio: Number(precio), fecha: nuevaFecha, hora: nuevaHora, modalidad, notas })
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`precio-${id}`}>Monto a cobrar (Gs)</Label>
            <Input
              id={`precio-${id}`}
              type="number"
              inputMode="numeric"
              min={0}
              step={1000}
              required
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`fecha-${id}`}>Fecha</Label>
              <Input id={`fecha-${id}`} type="date" disabled={bloqueaFecha} value={nuevaFecha} onChange={(e) => setNuevaFecha(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`hora-${id}`}>Hora</Label>
              <Input id={`hora-${id}`} type="time" step={300} disabled={bloqueaFecha} value={nuevaHora} onChange={(e) => setNuevaHora(e.target.value)} />
            </div>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium text-foreground">Modalidad</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["online", "presencial"] as const).map((m) => (
                <Button key={m} type="button" variant={modalidad === m ? "default" : "outline"} aria-pressed={modalidad === m} onClick={() => setModalidad(m)}>
                  {m === "online" ? "Online" : "Presencial"}
                </Button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`notas-${id}`}>Nota interna (no la ve el cliente)</Label>
            <Textarea id={`notas-${id}`} rows={3} maxLength={1000} value={notas} onChange={(e) => setNotas(e.target.value)} />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Volver
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Guardando..." : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CancelarDialog({
  open,
  onOpenChange,
  cliente,
  pending,
  onCancelar,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  cliente: string
  pending: boolean
  onCancelar: (motivo: string) => void
}) {
  const [motivo, setMotivo] = useState("")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar reserva</DialogTitle>
          <DialogDescription>
            Se libera el horario de {cliente}. Avisale por WhatsApp para coordinar una nueva fecha.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            onCancelar(motivo)
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motivo-cancelacion">Motivo</Label>
            <Textarea
              id="motivo-cancelacion"
              rows={3}
              required
              minLength={3}
              maxLength={300}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Volver
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Cancelando..." : "Cancelar reserva"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
