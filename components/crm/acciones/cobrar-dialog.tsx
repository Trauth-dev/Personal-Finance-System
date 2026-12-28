"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { formatGs } from "@/lib/crm/cuotas"

interface CobrarDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  descripcion: string
  montoSugerido: number
  onConfirmar: (monto: number, notas: string) => Promise<void>
}

export function CobrarDialog({ open, onOpenChange, descripcion, montoSugerido, onConfirmar }: CobrarDialogProps) {
  const [monto, setMonto] = useState("")
  const [notas, setNotas] = useState("")
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (open) {
      setMonto(String(Math.round(montoSugerido)))
      setNotas("")
    }
  }, [open, montoSugerido])

  const valor = Number(monto)
  const valido = Number.isFinite(valor) && valor > 0

  const confirmar = async () => {
    if (!valido) return
    setGuardando(true)
    try {
      await onConfirmar(valor, notas)
      onOpenChange(false)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar cobro</DialogTitle>
          <DialogDescription className="text-pretty">{descripcion}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            confirmar()
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="cobro-monto">Monto recibido</Label>
            <Input
              id="cobro-monto"
              type="number"
              inputMode="numeric"
              min={1}
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="h-12 text-lg font-semibold"
              autoFocus
            />
            <p className="text-xs text-muted-foreground">{`Saldo de la cuota: ${formatGs(montoSugerido)}`}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="cobro-notas">Nota (opcional)</Label>
            <Input id="cobro-notas" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej: pagó en efectivo" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!valido || guardando}>
              {guardando ? "Registrando..." : `Cobrar ${valido ? formatGs(valor) : ""}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
