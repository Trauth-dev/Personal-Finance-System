"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, Loader2, Search, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { PagoBancardAdmin } from "@/lib/bancard/admin-datos"
import { fmtFecha, fmtGs } from "@/components/admin/formato"

type Accion = "consultar" | "rollback"

export function PagosBancard({ pagos }: { pagos: PagoBancardAdmin[] }) {
  const router = useRouter()
  const [cargando, setCargando] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)

  async function ejecutar(accion: Accion, spid: number) {
    if (accion === "rollback" && !confirm(`¿Revertir el pago #${spid} en Bancard? Se deshace la activación del plan.`)) return
    setCargando(`${accion}-${spid}`)
    setMensaje(null)
    try {
      const res = await fetch(`/api/admin/bancard/${accion === "consultar" ? "consultar" : "rollback"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopProcessId: spid }),
      })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; claves?: string[]; responseCode?: string; message?: string; error?: string }
      if (accion === "consultar") {
        const yaRevertido = j.claves?.includes("AlreadyRollbackedError")
        setMensaje(
          j.ok
            ? { ok: true, texto: `#${spid}: Bancard respondió success (código ${j.responseCode ?? "-"}).` }
            : yaRevertido
              ? { ok: true, texto: `#${spid}: este pago ya fue revertido en Bancard. No hace falta hacer nada más.` }
              : { ok: false, texto: `#${spid}: ${j.claves?.join(", ") || j.error || "error"}` },
        )
      } else {
        setMensaje(res.ok ? { ok: true, texto: `#${spid}: rollback aceptado por Bancard.` } : { ok: false, texto: j.message ?? j.error ?? "Error" })
      }
      router.refresh()
    } finally {
      setCargando(null)
    }
  }

  return (
    <section aria-labelledby="bancard-titulo" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h2 id="bancard-titulo" className="text-base font-semibold text-foreground">
          Pagos Bancard · habilitación
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Para tildar los ítems de Pago ocasional: consultá un pago <span className="font-medium text-foreground">pagado</span>{" "}
          y revertilo el mismo día que se hizo. Estas operaciones salen desde tu servidor sin el campo test_client.
        </p>
      </div>

      {mensaje && (
        <p role="status" className={mensaje.ok ? "text-sm text-primary" : "text-sm text-destructive"}>
          {mensaje.texto}
        </p>
      )}

      {pagos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay pagos Bancard.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {pagos.map((p) => (
            <li key={p.shopProcessId} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  #{p.shopProcessId} · {fmtGs(p.monto)} · {p.estado}
                  <span className="text-muted-foreground"> · {p.entorno}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {fmtFecha(p.creado, true)}
                  {p.consultaOk && " · consulta OK"}
                  {p.rollbackOk && " · rollback OK"}
                  {p.ultimaOperacion &&
                    ` · última: ${p.ultimaOperacion.tipo} ${p.ultimaOperacion.resultado}${p.ultimaOperacion.claves.length ? ` (${p.ultimaOperacion.claves.join(", ")})` : ""}`}
                </span>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={cargando !== null} onClick={() => ejecutar("consultar", p.shopProcessId)}>
                  {cargando === `consultar-${p.shopProcessId}` ? <Loader2 className="size-4 animate-spin" /> : p.consultaOk ? <Check className="size-4" /> : <Search className="size-4" />}
                  Consultar
                </Button>
                {p.entorno === "staging" && p.estado === "pagado" && (
                  <Button size="sm" variant="outline" disabled={cargando !== null} onClick={() => ejecutar("rollback", p.shopProcessId)}>
                    {cargando === `rollback-${p.shopProcessId}` ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
                    Revertir
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
