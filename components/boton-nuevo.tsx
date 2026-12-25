"use client"

import Link from "next/link"
import { Plus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { usePerfil } from "@/lib/contexts/perfil-context"
import { ACCIONES_RAPIDAS, type TipoPerfil } from "@/lib/acciones-rapidas"
import { EVENTO_ABRIR_BUSCADOR } from "./buscador-global"

/** Botón flotante "+" con las altas más usadas del perfil activo y acceso al buscador. */
export function BotonNuevo() {
  const { perfilActual } = usePerfil()
  if (!perfilActual) return null
  const acciones = ACCIONES_RAPIDAS[perfilActual.tipo as TipoPerfil] ?? []

  return (
    <div className="fixed bottom-24 right-4 z-40 sm:bottom-6 sm:right-24">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" className="size-14 rounded-full shadow-lg" aria-label="Nueva carga rápida">
            <Plus className="size-6" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-60">
          <DropdownMenuLabel>Nuevo</DropdownMenuLabel>
          {acciones.map((a) => (
            <DropdownMenuItem key={a.href} asChild className="py-3">
              <Link href={a.href}>{a.label}</Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="py-3" onSelect={() => window.dispatchEvent(new Event(EVENTO_ABRIR_BUSCADOR))}>
            <Search className="size-4" aria-hidden="true" />
            <span>Buscar</span>
            <kbd className="ml-auto rounded border border-border px-1.5 text-xs text-muted-foreground">Ctrl K</kbd>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
