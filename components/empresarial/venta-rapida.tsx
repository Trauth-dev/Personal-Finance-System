"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { Minus, Plus, Search, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase/client"
import { usePerfil } from "@/lib/contexts/perfil-context"
import { formatMoney } from "@/lib/currency"
import { hoyPy } from "@/lib/fecha-py"
import { sumarDias } from "@/lib/crm/cuotas"
import { mensajeError } from "@/lib/empresarial/operaciones"
import { cn } from "@/lib/utils"
import { CajaSelect, cajaEfectiva, cajaParaGuardar, useCajasPerfil } from "./caja-select"

interface Producto {
  id: string
  nombre: string
  precio_venta: number | null
  stock_actual: number | null
}

interface Linea {
  producto: Producto
  cantidad: number
  precio: number
}

const SIN_CLIENTE = "sin-cliente"

export function VentaRapida() {
  const { perfilActual } = usePerfil()
  const { toast } = useToast()
  const perfilId = perfilActual?.id

  const productos = useSWR(perfilId ? ["vr-productos", perfilId] : null, async () => {
    const { data, error } = await createClient()
      .from("inventario")
      .select("id, nombre, precio_venta, stock_actual")
      .eq("perfil_id", perfilId!)
      .order("nombre")
    if (error) throw error
    return (data ?? []) as Producto[]
  })
  const clientes = useSWR(perfilActual ? ["vr-clientes", perfilActual.user_id] : null, async () => {
    const { data, error } = await createClient()
      .from("clientes")
      .select("id, nombre, apellido")
      .eq("user_id", perfilActual!.user_id)
      .neq("estado", "inactivo")
      .order("nombre")
    if (error) throw error
    return data ?? []
  })
  const { data: cajas, mutate: refrescarCajas } = useCajasPerfil(perfilId)

  const [busqueda, setBusqueda] = useState("")
  const [lineas, setLineas] = useState<Linea[]>([])
  const [credito, setCredito] = useState(false)
  const [vence, setVence] = useState(sumarDias(hoyPy(), 30))
  const [clienteId, setClienteId] = useState(SIN_CLIENTE)
  const [cajaElegida, setCajaElegida] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const lista = productos.data ?? []
    return (q ? lista.filter((p) => p.nombre.toLowerCase().includes(q)) : lista).slice(0, 40)
  }, [busqueda, productos.data])

  const total = lineas.reduce((s, l) => s + l.cantidad * l.precio, 0)
  const caja = cajaEfectiva(cajaElegida, cajas)
  const sinStock = lineas.find((l) => l.cantidad > Number(l.producto.stock_actual ?? 0))
  const valido =
    lineas.length > 0 &&
    !sinStock &&
    lineas.every((l) => l.cantidad > 0 && l.precio >= 0) &&
    (!credito || (clienteId !== SIN_CLIENTE && !!vence))

  const agregar = (p: Producto) => {
    setLineas((prev) => {
      const existe = prev.find((l) => l.producto.id === p.id)
      if (existe) return prev.map((l) => (l.producto.id === p.id ? { ...l, cantidad: l.cantidad + 1 } : l))
      return [...prev, { producto: p, cantidad: 1, precio: Number(p.precio_venta ?? 0) }]
    })
    setBusqueda("")
  }
  const actualizar = (id: string, cambios: Partial<Linea>) =>
    setLineas((prev) => prev.map((l) => (l.producto.id === id ? { ...l, ...cambios } : l)))
  const quitar = (id: string) => setLineas((prev) => prev.filter((l) => l.producto.id !== id))

  const cobrar = async () => {
    if (!perfilId || !valido) return
    setGuardando(true)
    const cliente = clientes.data?.find((c) => c.id === clienteId)
    try {
      const { error } = await createClient().rpc("emp_venta_rapida", {
        p_perfil_id: perfilId,
        p_items: lineas.map((l) => ({ producto_id: l.producto.id, cantidad: l.cantidad, precio_unitario: l.precio })),
        p_fecha: hoyPy(),
        p_estado_pago: credito ? "pendiente" : "pagado",
        p_fecha_vencimiento: credito ? vence : null,
        p_cliente_id: cliente?.id ?? null,
        p_cliente_nombre: cliente ? [cliente.nombre, cliente.apellido].filter(Boolean).join(" ") : null,
        p_notas: null,
        p_caja_id: credito ? null : cajaParaGuardar(caja),
      })
      if (error) throw error
      toast({
        title: credito ? "Venta a crédito registrada" : "Venta cobrada",
        description: `${formatMoney(total)}${credito ? " · quedó en Cuentas por cobrar" : ""}`,
      })
      setLineas([])
      setCredito(false)
      setClienteId(SIN_CLIENTE)
      productos.mutate()
      refrescarCajas()
    } catch (e) {
      toast({ title: "No se pudo registrar la venta", description: mensajeError(e, "Intentá de nuevo"), variant: "destructive" })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <section aria-labelledby="vr-productos" className="flex flex-col gap-3">
        <h2 id="vr-productos" className="sr-only">
          Productos
        </h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              if (e.key === "Enter" && filtrados[0]) {
                e.preventDefault()
                agregar(filtrados[0])
              }
            }}
            placeholder="Buscar producto y Enter para agregar"
            aria-label="Buscar producto"
            className="h-12 pl-10 text-base"
            autoFocus
          />
        </div>
        {productos.isLoading && <div className="h-40 animate-pulse rounded-xl bg-muted" aria-label="Cargando productos" />}
        {productos.data && productos.data.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
            {"Todavía no cargaste productos. Agregalos en Inventario > Productos."}
          </p>
        )}
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {filtrados.map((p) => {
            const stock = Number(p.stock_actual ?? 0)
            const enCarrito = lineas.find((l) => l.producto.id === p.id)?.cantidad ?? 0
            const agotado = stock - enCarrito <= 0
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={agotado}
                  onClick={() => agregar(p)}
                  className={cn(
                    "flex h-full w-full flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors",
                    agotado ? "cursor-not-allowed opacity-50" : "hover:border-primary hover:bg-primary/5",
                    enCarrito > 0 && "border-primary",
                  )}
                >
                  <span className="line-clamp-2 text-sm font-medium text-foreground">{p.nombre}</span>
                  <span className="text-base font-semibold text-foreground">{formatMoney(Number(p.precio_venta ?? 0))}</span>
                  <span className={cn("text-xs", stock <= 0 ? "text-destructive" : "text-muted-foreground")}>
                    {stock <= 0 ? "Sin stock" : `Stock: ${stock}${enCarrito ? ` · en venta: ${enCarrito}` : ""}`}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <aside aria-labelledby="vr-ticket" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:sticky lg:top-4 lg:self-start">
        <h2 id="vr-ticket" className="text-lg font-semibold text-foreground">
          Venta actual
        </h2>
        {lineas.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Tocá un producto para agregarlo.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {lineas.map((l) => {
              const excede = l.cantidad > Number(l.producto.stock_actual ?? 0)
              return (
                <li key={l.producto.id} className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">{l.producto.nombre}</span>
                    <button
                      type="button"
                      onClick={() => quitar(l.producto.id)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Quitar ${l.producto.nombre}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9"
                      aria-label="Restar uno"
                      onClick={() => (l.cantidad <= 1 ? quitar(l.producto.id) : actualizar(l.producto.id, { cantidad: l.cantidad - 1 }))}
                    >
                      <Minus className="size-4" />
                    </Button>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0.01}
                      step="any"
                      value={l.cantidad}
                      onChange={(e) => actualizar(l.producto.id, { cantidad: Number(e.target.value) })}
                      className="h-9 w-16 text-center"
                      aria-label={`Cantidad de ${l.producto.nombre}`}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9"
                      aria-label="Sumar uno"
                      onClick={() => actualizar(l.producto.id, { cantidad: l.cantidad + 1 })}
                    >
                      <Plus className="size-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground">×</span>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={l.precio}
                      onChange={(e) => actualizar(l.producto.id, { precio: Number(e.target.value) })}
                      className="h-9 flex-1"
                      aria-label={`Precio de ${l.producto.nombre}`}
                    />
                  </div>
                  {excede && <p className="text-xs text-destructive">{`Solo hay ${Number(l.producto.stock_actual ?? 0)} en stock`}</p>}
                </li>
              )
            })}
          </ul>
        )}

        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de pago">
          {[false, true].map((c) => (
            <Button
              key={String(c)}
              type="button"
              role="radio"
              aria-checked={credito === c}
              variant={credito === c ? "default" : "outline"}
              className="h-11"
              onClick={() => setCredito(c)}
            >
              {c ? "A crédito" : "Contado"}
            </Button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="vr-cliente">{credito ? "Cliente (obligatorio)" : "Cliente (opcional)"}</Label>
          <Select value={clienteId} onValueChange={setClienteId}>
            <SelectTrigger id="vr-cliente" className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_CLIENTE}>Sin cliente</SelectItem>
              {clientes.data?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {[c.nombre, c.apellido].filter(Boolean).join(" ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {credito ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="vr-vence">Vence</Label>
            <Input id="vr-vence" type="date" min={hoyPy()} value={vence} onChange={(e) => setVence(e.target.value)} className="h-11" />
          </div>
        ) : (
          <CajaSelect id="vr-caja" label="Entra a la caja" cajas={cajas} value={caja} onChange={setCajaElegida} />
        )}

        <div className="flex items-baseline justify-between border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">Total</span>
          <span className="text-3xl font-bold text-foreground">{formatMoney(total)}</span>
        </div>
        <Button className="h-14 text-lg" disabled={!valido || guardando} onClick={cobrar}>
          {guardando ? "Registrando..." : credito ? "Registrar a crédito" : "Cobrar"}
        </Button>
      </aside>
    </div>
  )
}
