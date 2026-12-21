"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"
import type { ProfesionalDB, Resultado } from "@/lib/asesorias/tipos"
import { actualizarProfesionalAdmin, guardarAjustesProfesional } from "@/app/asesorias/actions"

function useGuardar() {
  const router = useRouter()
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const guardar = (accion: () => Promise<Resultado>) => {
    setAviso(null)
    startTransition(async () => {
      const r = await accion()
      setAviso(r.ok ? { ok: true, texto: r.mensaje } : { ok: false, texto: r.error })
      if (r.ok) router.refresh()
    })
  }
  return { aviso, pending, guardar }
}

function Aviso({ aviso }: { aviso: { ok: boolean; texto: string } | null }) {
  if (!aviso) return null
  return (
    <p role={aviso.ok ? "status" : "alert"} className={cn("text-sm", aviso.ok ? "text-emerald-700" : "text-destructive")}>
      {aviso.texto}
    </p>
  )
}

export function AjustesProfesional({ profesional, esAdmin }: { profesional: ProfesionalDB; esAdmin: boolean }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <AjustesCobro profesional={profesional} />
      {esAdmin && <AjustesAdmin profesional={profesional} />}
    </div>
  )
}

function AjustesCobro({ profesional }: { profesional: ProfesionalDB }) {
  const [precio, setPrecio] = useState(String(profesional.precio_base))
  const [duracion, setDuracion] = useState(String(profesional.duracion_min))
  const [telefono, setTelefono] = useState(profesional.telefono ?? "")
  const { aviso, pending, guardar } = useGuardar()

  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault()
        guardar(() =>
          guardarAjustesProfesional(profesional.id, {
            precio_base: Number(precio),
            duracion_min: Number(duracion),
            telefono,
          }),
        )
      }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold text-foreground">Tarifa y sesión</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          El precio se aplica a las reservas nuevas. Para un cliente puntual, editá el monto en su reserva.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ajuste-precio">Precio por sesión (Gs)</Label>
          <Input id="ajuste-precio" type="number" inputMode="numeric" min={0} step={1000} required value={precio} onChange={(e) => setPrecio(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ajuste-duracion">Duración (minutos)</Label>
          <Input id="ajuste-duracion" type="number" inputMode="numeric" min={15} max={240} step={5} required value={duracion} onChange={(e) => setDuracion(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ajuste-telefono">WhatsApp del profesional</Label>
        <Input id="ajuste-telefono" type="tel" autoComplete="tel" maxLength={30} value={telefono} onChange={(e) => setTelefono(e.target.value)} />
      </div>
      <div className="flex items-center justify-end gap-3">
        <Aviso aviso={aviso} />
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </form>
  )
}

function AjustesAdmin({ profesional }: { profesional: ProfesionalDB }) {
  const [email, setEmail] = useState(profesional.email ?? "")
  const [comision, setComision] = useState(String(profesional.comision_pct))
  const [activo, setActivo] = useState(profesional.activo)
  const { aviso, pending, guardar } = useGuardar()

  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault()
        guardar(() => actualizarProfesionalAdmin(profesional.id, { email, comision_pct: Number(comision), activo }))
      }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold text-foreground">Acceso y comisión (sólo admin)</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Quien inicie sesión con este correo verificado ve su panel en <span className="font-mono">/profesional</span>.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-email">Correo del profesional</Label>
        <Input id="admin-email" type="email" autoComplete="off" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-comision">Comisión de Prospera+ (%)</Label>
        <Input id="admin-comision" type="number" inputMode="decimal" min={0} max={100} step={0.5} required value={comision} onChange={(e) => setComision(e.target.value)} />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="admin-activo" checked={activo} onCheckedChange={(v) => setActivo(v === true)} />
        <Label htmlFor="admin-activo" className="font-normal">
          Agenda abierta para reservas de clientes
        </Label>
      </div>
      <div className="flex items-center justify-end gap-3">
        <Aviso aviso={aviso} />
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </form>
  )
}
