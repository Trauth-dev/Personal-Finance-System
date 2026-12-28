"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { createClient } from "@/lib/supabase/client"
import { hoyPy } from "@/lib/fecha-py"
import { formatGs, sumarDias } from "@/lib/crm/cuotas"
import { timestampPy } from "@/lib/crm/hoy"
import { crearVentaCRM } from "@/lib/crm/ventas"

interface BaseProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clienteId: string
  clienteNombre: string
  userId: string
  perfilId: string
  onGuardado: (mensaje: string) => void
  onError: (mensaje: string) => void
}

function useEnvio(onOpenChange: (o: boolean) => void, onError: (m: string) => void) {
  const [guardando, setGuardando] = useState(false)
  const enviar = async (accion: () => Promise<void>) => {
    setGuardando(true)
    try {
      await accion()
      onOpenChange(false)
    } catch (e) {
      onError(e instanceof Error ? e.message : "No se pudo guardar")
    } finally {
      setGuardando(false)
    }
  }
  return { guardando, enviar }
}

export function NotaDialog(props: BaseProps) {
  const { open, onOpenChange, clienteId, clienteNombre, userId, perfilId, onGuardado, onError } = props
  const [nota, setNota] = useState("")
  const [recordar, setRecordar] = useState("")
  const { guardando, enviar } = useEnvio(onOpenChange, onError)

  useEffect(() => {
    if (open) {
      setNota("")
      setRecordar("")
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nueva nota</DialogTitle>
          <DialogDescription>{clienteNombre}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!nota.trim()) return
            enviar(async () => {
              const { error } = await createClient()
                .from("crm_seguimientos")
                .insert({
                  user_id: userId,
                  perfil_id: perfilId,
                  cliente_id: clienteId,
                  nota: nota.trim().slice(0, 2000),
                  recordatorio_fecha: recordar || null,
                  recordatorio_completado: !recordar,
                  tipo_seguimiento: "general",
                })
              if (error) throw new Error(error.message)
              onGuardado(recordar ? "Nota guardada con recordatorio" : "Nota guardada")
            })
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="nota-texto">Qué pasó</Label>
            <Textarea
              id="nota-texto"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej: le interesó el plan de 12 cuotas"
              maxLength={2000}
              rows={4}
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="nota-recordar">Recordarme volver a contactarlo (opcional)</Label>
            <Input id="nota-recordar" type="date" min={hoyPy()} value={recordar} onChange={(e) => setRecordar(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!nota.trim() || guardando}>
              {guardando ? "Guardando..." : "Guardar nota"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const TIPOS_CITA = [
  { value: "presentacion", label: "Presentación" },
  { value: "seguimiento", label: "Seguimiento" },
  { value: "cierre", label: "Cierre" },
  { value: "otro", label: "Otro" },
]

export function CitaDialog(props: BaseProps) {
  const { open, onOpenChange, clienteId, clienteNombre, userId, perfilId, onGuardado, onError } = props
  const [fecha, setFecha] = useState(hoyPy())
  const [hora, setHora] = useState("10:00")
  const [tipo, setTipo] = useState("presentacion")
  const [lugar, setLugar] = useState("")
  const { guardando, enviar } = useEnvio(onOpenChange, onError)

  useEffect(() => {
    if (open) {
      setFecha(sumarDias(hoyPy(), 1))
      setHora("10:00")
      setTipo("presentacion")
      setLugar("")
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Agendar cita</DialogTitle>
          <DialogDescription>{clienteNombre}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            enviar(async () => {
              const label = TIPOS_CITA.find((t) => t.value === tipo)?.label ?? "Cita"
              const { error } = await createClient()
                .from("crm_agendamientos")
                .insert({
                  user_id: userId,
                  perfil_id: perfilId,
                  cliente_id: clienteId,
                  titulo: `${label} · ${clienteNombre}`.slice(0, 200),
                  tipo,
                  fecha_hora: timestampPy(fecha, hora),
                  duracion_minutos: 60,
                  lugar: lugar.trim().slice(0, 300) || null,
                  estado: "pendiente",
                })
              if (error) throw new Error(error.message)
              onGuardado("Cita agendada")
            })
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cita-fecha">Fecha</Label>
              <Input id="cita-fecha" type="date" required min={hoyPy()} value={fecha} onChange={(e) => setFecha(e.target.value)} className="h-11" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cita-hora">Hora</Label>
              <Input id="cita-hora" type="time" required value={hora} onChange={(e) => setHora(e.target.value)} className="h-11" />
            </div>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Tipo</legend>
            <div className="grid grid-cols-2 gap-2">
              {TIPOS_CITA.map((t) => (
                <Button key={t.value} type="button" variant={tipo === t.value ? "default" : "outline"} onClick={() => setTipo(t.value)}>
                  {t.label}
                </Button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-2">
            <Label htmlFor="cita-lugar">Lugar (opcional)</Label>
            <Input id="cita-lugar" value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="Ej: casa del cliente" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!fecha || !hora || guardando}>
              {guardando ? "Guardando..." : "Agendar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function VentaDialog(props: BaseProps & { perfilEmpresarialId: string | null }) {
  const { open, onOpenChange, clienteId, clienteNombre, userId, perfilId, perfilEmpresarialId, onGuardado, onError } = props
  const [descripcion, setDescripcion] = useState("")
  const [total, setTotal] = useState("")
  const [tipoPago, setTipoPago] = useState<"contado" | "cuotas">("contado")
  const [entrega, setEntrega] = useState("0")
  const [cuotas, setCuotas] = useState("6")
  const [frecuencia, setFrecuencia] = useState("30")
  const [primera, setPrimera] = useState(sumarDias(hoyPy(), 30))
  const { guardando, enviar } = useEnvio(onOpenChange, onError)

  useEffect(() => {
    if (open) {
      setDescripcion("")
      setTotal("")
      setTipoPago("contado")
      setEntrega("0")
      setCuotas("6")
      setFrecuencia("30")
      setPrimera(sumarDias(hoyPy(), 30))
    }
  }, [open])

  const montoTotal = Number(total)
  const montoEntrega = Number(entrega) || 0
  const numCuotas = Number(cuotas)
  const valorCuota = tipoPago === "cuotas" && numCuotas > 0 ? (montoTotal - montoEntrega) / numCuotas : 0
  const valido =
    montoTotal > 0 && (tipoPago === "contado" || (numCuotas >= 1 && numCuotas <= 120 && montoEntrega >= 0 && montoEntrega < montoTotal))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar venta</DialogTitle>
          <DialogDescription>{clienteNombre}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!valido) return
            enviar(async () => {
              await crearVentaCRM({
                userId,
                perfilId,
                perfilEmpresarialId,
                clienteId,
                productoId: null,
                precioCosto: null,
                cantidad: 1,
                descripcion: descripcion.trim().slice(0, 300),
                montoTotal,
                tipoPago,
                montoInicial: montoEntrega,
                numCuotas,
                frecuenciaDias: Number(frecuencia),
                fechaVenta: hoyPy(),
                fechaInicioCuotas: primera,
              })
              onGuardado("Venta registrada")
            })
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="venta-desc">Qué vendiste</Label>
            <Input id="venta-desc" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej: juego de ollas" autoFocus />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="venta-total">Total</Label>
            <Input
              id="venta-total"
              type="number"
              inputMode="numeric"
              min={1}
              required
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              className="h-12 text-lg font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de pago">
            {(["contado", "cuotas"] as const).map((t) => (
              <Button
                key={t}
                type="button"
                role="radio"
                aria-checked={tipoPago === t}
                variant={tipoPago === t ? "default" : "outline"}
                className="h-11"
                onClick={() => setTipoPago(t)}
              >
                {t === "contado" ? "Contado" : "En cuotas"}
              </Button>
            ))}
          </div>
          {tipoPago === "cuotas" && (
            <div className="flex flex-col gap-3 rounded-lg bg-secondary/60 p-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="venta-entrega">Entrega</Label>
                  <Input id="venta-entrega" type="number" inputMode="numeric" min={0} value={entrega} onChange={(e) => setEntrega(e.target.value)} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="venta-cuotas">Cuotas</Label>
                  <Input id="venta-cuotas" type="number" inputMode="numeric" min={1} max={120} value={cuotas} onChange={(e) => setCuotas(e.target.value)} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="venta-frec">Cada (días)</Label>
                  <Input id="venta-frec" type="number" inputMode="numeric" min={1} max={365} value={frecuencia} onChange={(e) => setFrecuencia(e.target.value)} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="venta-primera">1ra cuota</Label>
                  <Input id="venta-primera" type="date" value={primera} onChange={(e) => setPrimera(e.target.value)} />
                </div>
              </div>
              {valorCuota > 0 && (
                <p className="text-sm text-foreground">{`${numCuotas} cuotas de ${formatGs(valorCuota)}`}</p>
              )}
            </div>
          )}
          {tipoPago === "contado" && !perfilEmpresarialId && (
            <p className="text-xs text-muted-foreground">Si creás un perfil Empresarial, las ventas al contado se suman a tus ingresos.</p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!valido || guardando}>
              {guardando ? "Guardando..." : "Registrar venta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
