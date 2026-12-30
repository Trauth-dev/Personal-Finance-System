"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Copy, MapPin, Monitor, Plus, Trash2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { DIAS_LARGOS, generarTurnos } from "@/lib/asesorias/tiempo"
import { MODALIDADES_BLOQUE, type BloqueDisponibilidad, type ModalidadBloque, type ProfesionalDB } from "@/lib/asesorias/tipos"
import { guardarDisponibilidad } from "@/app/asesorias/actions"

type Bloque = { dia_semana: number; hora_inicio: string; hora_fin: string; modalidad: ModalidadBloque }
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0]

const MODALIDAD_INFO: Record<ModalidadBloque, { label: string; icon: typeof Monitor }> = {
  online: { label: "Online", icon: Monitor },
  presencial: { label: "Presencial", icon: MapPin },
  ambas: { label: "Ambas", icon: Users },
}

function firma(bs: Bloque[]) {
  return JSON.stringify(
    [...bs].sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio)),
  )
}

export function DisponibilidadEditor({
  profesional,
  bloquesIniciales,
}: {
  profesional: ProfesionalDB
  bloquesIniciales: BloqueDisponibilidad[]
}) {
  const router = useRouter()
  const [inicial] = useState<Bloque[]>(() =>
    bloquesIniciales.map(({ dia_semana, hora_inicio, hora_fin, modalidad }) => ({
      dia_semana,
      hora_inicio,
      hora_fin,
      modalidad: modalidad ?? "ambas",
    })),
  )
  const [guardado, setGuardado] = useState(() => firma(inicial))
  const [bloques, setBloques] = useState<Bloque[]>(inicial)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const sinGuardar = firma(bloques) !== guardado

  const actualizar = <K extends keyof Bloque>(index: number, campo: K, valor: Bloque[K]) =>
    setBloques((bs) => bs.map((b, i) => (i === index ? { ...b, [campo]: valor } : b)))

  const agregar = (dia: number) =>
    setBloques((bs) => {
      const ultimo = bs.filter((b) => b.dia_semana === dia).at(-1)
      return [
        ...bs,
        ultimo
          ? { dia_semana: dia, hora_inicio: ultimo.hora_fin, hora_fin: "20:00", modalidad: ultimo.modalidad }
          : { dia_semana: dia, hora_inicio: "09:00", hora_fin: "12:00", modalidad: "ambas" },
      ]
    })

  const copiarALaborables = (dia: number) =>
    setBloques((bs) => {
      const origen = bs.filter((b) => b.dia_semana === dia)
      const destino = [1, 2, 3, 4, 5].filter((d) => d !== dia)
      return [
        ...bs.filter((b) => !destino.includes(b.dia_semana)),
        ...destino.flatMap((d) => origen.map((b) => ({ ...b, dia_semana: d }))),
      ]
    })

  const guardar = () => {
    setAviso(null)
    startTransition(async () => {
      const r = await guardarDisponibilidad(profesional.id, bloques)
      setAviso(r.ok ? { ok: true, texto: r.mensaje } : { ok: false, texto: r.error })
      if (r.ok) {
        setGuardado(firma(bloques))
        router.refresh()
      }
    })
  }

  const turnosSemana = ORDEN_DIAS.reduce(
    (acc, d) =>
      acc +
      generarTurnos(
        bloques.filter((b) => b.dia_semana === d && b.hora_fin > b.hora_inicio),
        profesional.duracion_min,
      ).length,
    0,
  )

  return (
    <section aria-labelledby="titulo-horarios" className="flex flex-col rounded-lg border border-border bg-card">
      <header className="flex flex-col gap-1 border-b border-border p-4">
        <h2 id="titulo-horarios" className="font-semibold text-foreground">
          Horarios disponibles de {profesional.nombre}
        </h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          Agregá bloques por día y elegí si en ese horario atendés <strong className="text-foreground">online</strong>,{" "}
          <strong className="text-foreground">presencial</strong> o ambas. Los clientes reservan turnos de{" "}
          {profesional.duracion_min} minutos dentro de esos bloques. Hoy ofrecés{" "}
          <span className="font-medium text-foreground">{turnosSemana} turnos por semana</span>.
        </p>
      </header>

      <ul className="flex flex-col divide-y divide-border">
        {ORDEN_DIAS.map((dia) => {
          const delDia = bloques.map((b, i) => ({ b, i })).filter(({ b }) => b.dia_semana === dia)
          return (
            <li key={dia} className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-start">
              <div className="flex w-32 shrink-0 items-center gap-2 lg:pt-2">
                <span
                  className={cn("size-2 rounded-full", delDia.length ? "bg-emerald-500" : "bg-border")}
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-foreground">{DIAS_LARGOS[dia]}</span>
              </div>
              <div className="flex flex-1 flex-col gap-2">
                {delDia.length === 0 && <p className="text-sm text-muted-foreground lg:pt-2">No disponible</p>}
                {delDia.map(({ b, i }) => {
                  const invalido = b.hora_fin <= b.hora_inicio
                  return (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <Input
                        type="time"
                        step={300}
                        aria-label={`${DIAS_LARGOS[dia]} desde`}
                        value={b.hora_inicio}
                        onChange={(e) => actualizar(i, "hora_inicio", e.target.value)}
                        className="w-28"
                        aria-invalid={invalido}
                      />
                      <span className="text-sm text-muted-foreground">a</span>
                      <Input
                        type="time"
                        step={300}
                        aria-label={`${DIAS_LARGOS[dia]} hasta`}
                        value={b.hora_fin}
                        onChange={(e) => actualizar(i, "hora_fin", e.target.value)}
                        className="w-28"
                        aria-invalid={invalido}
                      />
                      <div
                        role="radiogroup"
                        aria-label={`Modalidad del bloque de ${DIAS_LARGOS[dia]} ${b.hora_inicio}`}
                        className="flex rounded-md border border-border p-0.5"
                      >
                        {MODALIDADES_BLOQUE.map((m) => {
                          const { label, icon: Icon } = MODALIDAD_INFO[m]
                          const activo = b.modalidad === m
                          return (
                            <button
                              key={m}
                              type="button"
                              role="radio"
                              aria-checked={activo}
                              onClick={() => actualizar(i, "modalidad", m)}
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors",
                                activo
                                  ? "bg-primary text-primary-foreground"
                                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                              )}
                            >
                              <Icon className="size-3.5" aria-hidden="true" />
                              {label}
                            </button>
                          )
                        })}
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Quitar bloque de ${DIAS_LARGOS[dia]}`}
                        onClick={() => setBloques((bs) => bs.filter((_, j) => j !== i))}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                      {invalido && (
                        <p role="alert" className="w-full text-xs text-destructive">
                          La hora de fin debe ser posterior al inicio.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
              <div className="flex flex-wrap gap-2 self-start">
                {delDia.length > 0 && dia >= 1 && dia <= 5 && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => copiarALaborables(dia)}>
                    <Copy className="size-4" aria-hidden="true" />
                    Copiar a Lun–Vie
                  </Button>
                )}
                <Button type="button" size="sm" variant="outline" onClick={() => agregar(dia)}>
                  <Plus className="size-4" aria-hidden="true" />
                  Bloque
                </Button>
              </div>
            </li>
          )
        })}
      </ul>

      <footer className="sticky bottom-0 flex flex-col gap-2 rounded-b-lg border-t border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
        <p className="text-xs text-muted-foreground">
          {sinGuardar ? (
            <span className="font-medium text-amber-600">Tenés cambios sin guardar.</span>
          ) : (
            "Las reservas ya agendadas no se modifican al cambiar los horarios."
          )}
        </p>
        <div className="flex items-center gap-3">
          {aviso && (
            <p
              role={aviso.ok ? "status" : "alert"}
              className={cn("text-sm", aviso.ok ? "text-emerald-600" : "text-destructive")}
            >
              {aviso.texto}
            </p>
          )}
          <Button onClick={guardar} disabled={pending || !sinGuardar}>
            {pending ? "Guardando..." : "Guardar horarios"}
          </Button>
        </div>
      </footer>
    </section>
  )
}
