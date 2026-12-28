"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { hoyPy } from "@/lib/fecha-py"
import { sumarDias } from "@/lib/crm/cuotas"

interface ReprogramarDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  titulo: string
  onConfirmar: (fecha: string) => Promise<void>
}

const RAPIDAS = [
  { label: "Mañana", dias: 1 },
  { label: "En 3 días", dias: 3 },
  { label: "En 1 semana", dias: 7 },
  { label: "En 1 mes", dias: 30 },
]

export function ReprogramarDialog({ open, onOpenChange, titulo, onConfirmar }: ReprogramarDialogProps) {
  const hoy = hoyPy()
  const [fecha, setFecha] = useState(sumarDias(hoy, 1))
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (open) setFecha(sumarDias(hoyPy(), 1))
  }, [open])

  const confirmar = async () => {
    setGuardando(true)
    try {
      await onConfirmar(fecha)
      onOpenChange(false)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reprogramar</DialogTitle>
          <DialogDescription className="text-pretty">{titulo}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2">
            {RAPIDAS.map((r) => {
              const valor = sumarDias(hoy, r.dias)
              return (
                <Button
                  key={r.label}
                  type="button"
                  variant={fecha === valor ? "default" : "outline"}
                  className="h-11"
                  onClick={() => setFecha(valor)}
                >
                  {r.label}
                </Button>
              )
            })}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reprogramar-fecha">Otra fecha</Label>
            <Input
              id="reprogramar-fecha"
              type="date"
              min={hoy}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="h-11"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={!fecha || guardando}>
            {guardando ? "Guardando..." : "Reprogramar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
