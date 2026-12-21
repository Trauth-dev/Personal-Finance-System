"use client"

import { useState, useTransition } from "react"
import { CalendarCheck, Monitor, MapPin, Info, CheckCircle2 } from "lucide-react"
import { mutate } from "swr"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { formatGuaranies } from "@/lib/asesoramiento/areas-config"
import { crearReserva } from "@/app/asesorias/actions"
import type { AgendamientoSeleccion } from "./agendamiento-panel"

interface ConfirmacionDialogProps {
  seleccion: AgendamientoSeleccion | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ConfirmacionDialog({ seleccion, open, onOpenChange }: ConfirmacionDialogProps) {
  const [telefono, setTelefono] = useState("")
  const [notas, setNotas] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [enviada, setEnviada] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!seleccion) return null

  const { area, profesional, modalidad, servicioId, primeraSesion, fechaISO, fecha, hora, temas } = seleccion
  const servicio = area.servicios.find((s) => s.id === servicioId)
  const temasLabels = temas.map((id) => area.temas.find((t) => t.id === id)?.label).filter(Boolean).join(", ")
  const fechaTexto = new Date(fechaISO).toLocaleDateString("es-PY", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })

  const cambiarApertura = (abierto: boolean) => {
    if (!abierto) {
      setError(null)
      setEnviada(null)
    }
    onOpenChange(abierto)
  }

  const enviar = () => {
    setError(null)
    startTransition(async () => {
      const r = await crearReserva({
        profesionalId: profesional.id,
        servicioId,
        temas,
        modalidad,
        fecha,
        hora,
        primeraSesion,
        telefono,
        notas,
      })
      mutate(["turnos", profesional.id, fecha])
      if (r.ok) {
        setEnviada(r.mensaje)
        setNotas("")
      } else setError(r.error)
    })
  }

  return (
    <Dialog open={open} onOpenChange={cambiarApertura}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className={cn("flex h-10 w-10 items-center justify-center rounded-full text-white", area.theme.bg)}>
              {enviada ? <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> : <CalendarCheck className="w-5 h-5" aria-hidden="true" />}
            </span>
            <DialogTitle>{enviada ? "Reserva enviada" : "Resumen de tu agendamiento"}</DialogTitle>
          </div>
        </DialogHeader>

        <dl className="space-y-3 py-2 text-sm">
          <Row label="Área" value={area.nombre} />
          {temasLabels && <Row label="Temas" value={temasLabels} />}
          <Row label="Profesional" value={profesional.nombre} />
          {servicio && <Row label="Servicio" value={servicio.label} />}
          <Row
            label="Modalidad"
            value={
              <span className="inline-flex items-center gap-1.5">
                {modalidad === "online" ? <Monitor className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                {modalidad === "online" ? "Online" : "Presencial"}
              </span>
            }
          />
          <Row label="Fecha" value={<span className="capitalize">{fechaTexto}</span>} />
          <Row label="Hora" value={hora} />
          <Row label="Primera sesión" value={primeraSesion ? "Sí" : "No"} />
          <Row label="Precio" value={<span className="font-bold">{formatGuaranies(profesional.precioPorSesion)}</span>} />
        </dl>

        {enviada ? (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{enviada}</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reserva-telefono">WhatsApp de contacto</Label>
                <Input
                  id="reserva-telefono"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="Ej: 0981 123 456 (si lo dejás vacío usamos el de tu perfil)"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  maxLength={30}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reserva-notas">Comentario para el profesional (opcional)</Label>
                <Textarea
                  id="reserva-notas"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  maxLength={500}
                  rows={2}
                />
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
              <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                El profesional revisa tu solicitud y te confirma por WhatsApp. El monto final y el pago se coordinan con
                el profesional.
              </p>
            </div>
            {error && (
              <p className="text-sm font-medium text-red-600" role="alert">
                {error}
              </p>
            )}
          </>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={() => cambiarApertura(false)}>
            {enviada ? "Cerrar" : "Volver"}
          </Button>
          {!enviada && (
            <Button type="button" disabled={pending} onClick={enviar} className={cn("text-white", area.theme.bg, area.theme.bgHover)}>
              {pending ? "Enviando..." : "Solicitar reserva"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-800 text-right">{value}</dd>
    </div>
  )
}
