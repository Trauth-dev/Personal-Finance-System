"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, Circle, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ProfesionalDB } from "@/lib/asesorias/tipos"
import { cambiarAgendaAbierta } from "@/app/asesorias/actions"

export function EstadoAgenda({ profesional, bloques }: { profesional: ProfesionalDB; bloques: number }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)
  const recibiendo = profesional.activo && bloques > 0

  const cambiar = (abierta: boolean) => {
    setAviso(null)
    startTransition(async () => {
      const r = await cambiarAgendaAbierta(profesional.id, abierta)
      setAviso(r.ok ? { ok: true, texto: r.mensaje } : { ok: false, texto: r.error })
      if (r.ok) router.refresh()
    })
  }

  return (
    <section
      aria-labelledby="titulo-estado-agenda"
      className={cn(
        "flex flex-col gap-4 rounded-lg border p-4 md:flex-row md:items-center md:justify-between",
        recibiendo ? "border-emerald-500/40 bg-emerald-500/5" : "border-amber-500/40 bg-amber-500/5",
      )}
    >
      <div className="flex flex-col gap-2">
        <h2 id="titulo-estado-agenda" className="font-semibold text-foreground">
          {recibiendo ? "Tu agenda está abierta: los clientes ya pueden reservar" : "Tu agenda todavía no recibe reservas"}
        </h2>
        <ol className="flex flex-col gap-1 text-sm md:flex-row md:gap-6">
          <Paso hecho={bloques > 0} texto={bloques > 0 ? `Horarios cargados (${bloques} bloques)` : "1. Cargá y guardá tus horarios"} />
          <Paso hecho={profesional.activo} texto={profesional.activo ? "Agenda abierta" : "2. Abrí tu agenda"} />
        </ol>
        {aviso && (
          <p role={aviso.ok ? "status" : "alert"} className={cn("text-sm", aviso.ok ? "text-emerald-600" : "text-destructive")}>
            {aviso.texto}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/personal/asesoramiento" target="_blank">
            <ExternalLink className="size-4" aria-hidden="true" />
            Ver como cliente
          </Link>
        </Button>
        {profesional.activo ? (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => cambiar(false)}>
            {pending ? "Guardando..." : "Cerrar agenda"}
          </Button>
        ) : (
          <Button size="sm" disabled={pending || bloques === 0} onClick={() => cambiar(true)}>
            {pending ? "Abriendo..." : "Abrir agenda"}
          </Button>
        )}
      </div>
    </section>
  )
}

function Paso({ hecho, texto }: { hecho: boolean; texto: string }) {
  const Icon = hecho ? CheckCircle2 : Circle
  return (
    <li className={cn("flex items-center gap-1.5", hecho ? "text-emerald-600" : "text-muted-foreground")}>
      <Icon className="size-4" aria-hidden="true" />
      {texto}
    </li>
  )
}
