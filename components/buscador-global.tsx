"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { ArrowRight, Package, Plus, User } from "lucide-react"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { createClient } from "@/lib/supabase/client"
import { usePerfil } from "@/lib/contexts/perfil-context"
import { ACCIONES_RAPIDAS, PANTALLAS, patronBusqueda, type TipoPerfil } from "@/lib/acciones-rapidas"

export const EVENTO_ABRIR_BUSCADOR = "abrir-buscador"

function useDebounce(valor: string, ms: number) {
  const [v, setV] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return v
}

export function BuscadorGlobal() {
  const router = useRouter()
  const { perfilActual } = usePerfil()
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState("")
  const q = useDebounce(texto.trim(), 250)
  const tipo = (perfilActual?.tipo ?? "personal") as TipoPerfil

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setAbierto((a) => !a)
      }
    }
    const onAbrir = () => setAbierto(true)
    window.addEventListener("keydown", onKey)
    window.addEventListener(EVENTO_ABRIR_BUSCADOR, onAbrir)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(EVENTO_ABRIR_BUSCADOR, onAbrir)
    }
  }, [])

  const buscarDatos = abierto && q.length >= 2 && perfilActual && tipo !== "personal"
  const { data, isLoading } = useSWR(
    buscarDatos ? ["buscador", tipo, perfilActual.id, q] : null,
    async () => {
      const supabase = createClient()
      const patron = patronBusqueda(q)
      const [clientes, productos] = await Promise.all([
        supabase
          .from("clientes")
          .select("id, nombre, apellido, telefono")
          .eq("user_id", perfilActual!.user_id)
          .or(`nombre.ilike.${patron},apellido.ilike.${patron},telefono.ilike.${patron}`)
          .limit(6),
        tipo === "empresarial"
          ? supabase.from("inventario").select("id, nombre").eq("perfil_id", perfilActual!.id).ilike("nombre", patron).limit(6)
          : Promise.resolve({ data: [] as { id: string; nombre: string }[] }),
      ])
      return { clientes: clientes.data ?? [], productos: productos.data ?? [] }
    },
    { keepPreviousData: true },
  )

  const ir = (href: string) => {
    setAbierto(false)
    setTexto("")
    router.push(href)
  }

  const filtro = texto.trim().toLowerCase()
  const acciones = ACCIONES_RAPIDAS[tipo].filter((a) => a.label.toLowerCase().includes(filtro))
  const pantallas = PANTALLAS[tipo].filter((p) => p.label.toLowerCase().includes(filtro))
  const clientes = q.length >= 2 ? (data?.clientes ?? []) : []
  const productos = q.length >= 2 ? (data?.productos ?? []) : []
  const nada = !acciones.length && !pantallas.length && !clientes.length && !productos.length

  return (
    <CommandDialog open={abierto} onOpenChange={setAbierto}>
      <CommandInput
        value={texto}
        onValueChange={setTexto}
        placeholder={tipo === "personal" ? "Buscar pantalla o acción..." : "Buscar cliente, producto o pantalla..."}
      />
      <CommandList>
        {nada && <CommandEmpty>{isLoading ? "Buscando..." : "Sin resultados"}</CommandEmpty>}
        {clientes.length > 0 && (
          <CommandGroup heading="Clientes">
            {clientes.map((c) => (
              <CommandItem
                key={c.id}
                value={`cliente-${c.id}`}
                onSelect={() => ir(tipo === "crm" ? `/dashboard/crm/clientes/${c.id}` : "/dashboard/empresarial/cuentas")}
              >
                <User aria-hidden="true" />
                <span>{[c.nombre, c.apellido].filter(Boolean).join(" ")}</span>
                {c.telefono && <span className="ml-auto text-xs text-muted-foreground">{c.telefono}</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {productos.length > 0 && (
          <CommandGroup heading="Productos">
            {productos.map((p) => (
              <CommandItem key={p.id} value={`producto-${p.id}`} onSelect={() => ir("/dashboard/empresarial/inventario")}>
                <Package aria-hidden="true" />
                <span>{p.nombre}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {acciones.length > 0 && (
          <CommandGroup heading="Acciones">
            {acciones.map((a) => (
              <CommandItem key={a.href} value={`accion-${a.href}`} onSelect={() => ir(a.href)}>
                <Plus aria-hidden="true" />
                <span>{a.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {pantallas.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Ir a">
              {pantallas.map((p) => (
                <CommandItem key={p.href} value={`pantalla-${p.href}`} onSelect={() => ir(p.href)}>
                  <ArrowRight aria-hidden="true" />
                  <span>{p.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  )
}
