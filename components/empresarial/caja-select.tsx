"use client"

import Link from "next/link"
import useSWR from "swr"
import { createClient } from "@/lib/supabase/client"
import { formatMoney } from "@/lib/currency"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export const SIN_CAJA = "sin-caja"

export interface CajaOpcion {
  id: string
  nombre: string
  monto_actual: number | null
  banco: string | null
  created_at: string | null
}

/** Cajas activas del perfil, de la más reciente a la más antigua. */
export function useCajasPerfil(perfilId?: string) {
  return useSWR(perfilId ? ["cajas-perfil", perfilId] : null, async ([, id]: [string, string]) => {
    const { data, error } = await createClient()
      .from("cajas_ahorro")
      .select("id, nombre, monto_actual, banco, created_at")
      .eq("perfil_id", id)
      .eq("activa", true)
      .order("created_at", { ascending: false })
    if (error) throw error
    return (data ?? []) as CajaOpcion[]
  })
}

/**
 * Caja efectiva: `elegida` es null mientras el usuario no tocó el selector,
 * y en ese caso se propone la caja más reciente (o la única).
 */
export function cajaEfectiva(elegida: string | null, cajas: CajaOpcion[] | undefined): string {
  if (elegida !== null) return elegida
  return cajas?.[0]?.id ?? SIN_CAJA
}

/** Valor para enviar al servidor: null si no se vincula a ninguna caja. */
export function cajaParaGuardar(valor: string): string | null {
  return valor && valor !== SIN_CAJA ? valor : null
}

interface CajaSelectProps {
  id: string
  label: string
  cajas: CajaOpcion[] | undefined
  value: string
  onChange: (valor: string) => void
  /** Monto que va a salir de la caja, para avisar si no alcanza el saldo. */
  montoSalida?: number
}

export function CajaSelect({ id, label, cajas, value, onChange, montoSalida }: CajaSelectProps) {
  const seleccionada = cajas?.find((c) => c.id === value)
  const saldoInsuficiente =
    !!seleccionada && !!montoSalida && montoSalida > Number(seleccionada.monto_actual ?? 0)

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Seleccionar caja" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={SIN_CAJA}>Sin caja (no mover saldo)</SelectItem>
          {cajas?.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {`${c.nombre}${c.banco ? ` · ${c.banco}` : ""} — ${formatMoney(Number(c.monto_actual ?? 0))}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {cajas && cajas.length === 0 && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {"Este perfil todavía no tiene cajas. "}
          <Link href="/dashboard/personal/cajas-ahorro" className="font-medium text-primary underline underline-offset-2">
            Creá una caja
          </Link>
          {" para que el dinero se refleje en su saldo."}
        </p>
      )}
      {saldoInsuficiente && (
        <p className="text-xs font-medium text-destructive">
          {`Saldo insuficiente en "${seleccionada.nombre}" (${formatMoney(Number(seleccionada.monto_actual ?? 0))}).`}
        </p>
      )}
    </div>
  )
}
