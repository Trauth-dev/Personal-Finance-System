"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { DIAS_LARGOS, generarTurnos } from "@/lib/asesorias/tiempo"
import type { BloqueDisponibilidad, ProfesionalDB } from "@/lib/asesorias/tipos"
import { guardarDisponibilidad } from "@/app/asesorias/actions"

type Bloque = { dia_semana: number; hora_inicio: string; hora_fin: string }
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0]

export function DisponibilidadEditor({
  profesional,
  bloquesIniciales,
}: {
  profesional: ProfesionalDB
  bloquesIniciales: BloqueDisponibilidad[]
}) {
  const router = useRouter()
  const [bloques, setBloques] = useState<Bloque[]>(() =>
    bloquesIniciales.map(({ dia_semana, hora_inicio, hora_fin }) => ({ dia_semana, hora_inicio, hora_fin })),
  )
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const actualizar = (index: number, campo: "hora_inicio" | "hora_fin", valor: string) =>
    setBloques((bs) => bs.map((b, i) => (i === index ? { ...b, [campo]: valor } : b)))

  const agregar = (dia: number) =>
    setBloques((bs) => {
      const ultimo = bs.filter((b) => b.dia_semana === dia).at(-1)
      return [...bs, ultimo ? { dia_semana: dia, hora_inicio: ultimo.hora_fin, hora_fin: "20:00" } : { dia_semana: dia, hora_inicio: "09:00", hora_fin: "12:00" }]
    })

  const guardar = () => {
    setAviso(null)
    startTransition(async () => {
      const r = await guardarDisponibilidad(profesional.id, bloques)
      setAviso(r.ok ? { ok: true, texto: r.mensaje } : { ok: false, texto: r.error })
      if (r.ok) router.refresh()
    })
  }

  const turnosSemana = ORDEN_DIAS.reduce(
    (acc, d) => acc + generarTurnos(bloques.filter((b) => b.dia_semana === d && b.hora_fin > b.hora_inicio), profesional.duracion_min).length,
    0,
  )

  return (
    <section aria-labelledby="titulo-horarios" className="flex flex-col gap-4 rounded-lg border border-border bg-card">
      <header className="flex flex-col gap-1 border-b border-border p-4">
        <h2 id="titulo-horarios" className="font-semibold text-foreground">
          Horarios disponibles de {profesional.nombre}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Los clientes sólo pueden reservar dentro de estos bloques, en turnos de {profesional.duracion_min} minutos. Hoy
          ofrecés <span className="font-medium text-foreground">{turnosSemana} turnos por semana</span>.
        </p>
      </header>

      <ul className="flex flex-col divide-y divide-border">
        {ORDEN_DIAS.map((dia) => {
          const delDia = bloques.map((b, i) => ({ b, i })).filter(({ b }) => b.dia_semana === dia)
          return (
            <li key={dia} className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-start">
              <div className="flex w-32 shrink-0 items-center gap-2 pt-2">
                <span className={cn("size-2 rounded-full", delDia.length ? "bg-emerald-500" : "bg-border")} aria-hidden="true" />
                <span className="text-sm font-medium text-foreground">{DIAS_LARGOS[dia]}</span>
              </div>
              <div className="flex flex-1 flex-col gap-2">
                {delDia.length === 0 && <p className="pt-2 text-sm text-muted-foreground">No disponible</p>}
                {delDia.map(({ b, i }) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      type="time"
                      step={300}
                      aria-label={`${DIAS_LARGOS[dia]} desde`}
                      value={b.hora_inicio}
                      onChange={(e) => actualizar(i, "hora_inicio", e.target.value)}
                      className="w-32"
                    />
                    <span className="text-sm text-muted-foreground">a</span>
                    <Input
                      type="time"
                      step={300}
                      aria-label={`${DIAS_LARGOS[dia]} hasta`}
                      value={b.hora_fin}
                      onChange={(e) => actualizar(i, "hora_fin", e.target.value)}
                      className="w-32"
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Quitar bloque de ${DIAS_LARGOS[dia]}`}
                      onClick={() => setBloques((bs) => bs.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => agregar(dia)} className="self-start">
                <Plus className="size-4" aria-hidden="true" />
                Bloque
              </Button>
            </li>
          )
        })}
      </ul>

      <footer className="flex flex-col gap-2 border-t border-border p-4 md:flex-row md:items-center md:justify-between">
        <p className="text-xs text-muted-foreground">Las reservas ya agendadas no se modifican al cambiar los horarios.</p>
        <div className="flex items-center gap-3">
          {aviso && (
            <p role={aviso.ok ? "status" : "alert"} className={cn("text-sm", aviso.ok ? "text-emerald-700" : "text-destructive")}>
              {aviso.texto}
            </p>
          )}
          <Button onClick={guardar} disabled={pending}>
            {pending ? "Guardando..." : "Guardar horarios"}
          </Button>
        </div>
      </footer>
    </section>
  )
}
