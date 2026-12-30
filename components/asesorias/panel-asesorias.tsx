"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { calcularMetricas, type MetricasProfesional, type ProfesionalDB, type ReservaDB } from "@/lib/asesorias/tipos"
import type { DatosPanelAsesorias } from "@/lib/asesorias/datos"
import { ReservaFila } from "./reserva-fila"
import { DisponibilidadEditor } from "./disponibilidad-editor"
import { AjustesProfesional } from "./ajustes-profesional"
import { EstadoAgenda } from "./estado-agenda"
import { fmtGs, fmtHoras, fmtMes, moverMes } from "./formato"

const TODOS = "todos"

export function PanelAsesorias({
  datos,
  esAdmin,
  email,
  basePath,
}: {
  datos: DatosPanelAsesorias
  esAdmin: boolean
  email: string
  basePath: string
}) {
  const router = useRouter()
  const varios = datos.profesionales.length > 1
  const [filtro, setFiltro] = useState<string>(varios ? TODOS : (datos.profesionales[0]?.id ?? TODOS))
  const [estado, setEstado] = useState<string>(TODOS)

  const porId = useMemo(() => new Map(datos.profesionales.map((p) => [p.id, p])), [datos.profesionales])
  const seleccion = filtro === TODOS ? null : (porId.get(filtro) ?? null)
  const delFiltro = (r: ReservaDB) => filtro === TODOS || r.profesional_id === filtro

  const metricasPorProfesional = useMemo(
    () =>
      datos.profesionales.map((p) => ({
        p,
        m: calcularMetricas(
          datos.reservas.filter((r) => r.profesional_id === p.id),
          p.comision_pct,
        ),
        bloques: datos.disponibilidad.filter((b) => b.profesional_id === p.id).length,
      })),
    [datos],
  )
  const total = sumar(metricasPorProfesional.filter(({ p }) => filtro === TODOS || p.id === filtro).map((x) => x.m))

  const proximas = datos.proximas.filter(delFiltro)
  const delMes = datos.reservas.filter(delFiltro).filter((r) => estado === TODOS || r.estado === estado)
  const nombre = (id: string) => porId.get(id)?.nombre ?? "Profesional"
  const profesionalHorarios = seleccion ?? datos.profesionales[0] ?? null

  if (!datos.profesionales.length) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-foreground">Todavía no tenés un perfil profesional asignado</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Pedile al administrador que vincule tu correo ({email}) a tu perfil de profesional.
        </p>
        <Button asChild variant="outline" className="self-center">
          <Link href="/dashboard">Volver a la app</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <Link
            href={esAdmin ? "/admin" : "/dashboard/personal/asesoramiento"}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3" aria-hidden="true" />
            {esAdmin ? "Volver a administración" : "Volver a la app"}
          </Link>
          <h1 className="text-balance text-2xl font-semibold text-foreground">
            {esAdmin ? "Asesorías · Panel de administrador" : `Agenda de ${datos.profesionales[0].nombre}`}
          </h1>
          <p className="text-sm text-muted-foreground">
            {email}
            {esAdmin ? " · acceso completo a todos los profesionales" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Cambiar mes" className="flex items-center rounded-md border border-border bg-card">
            <Button asChild variant="ghost" size="icon" aria-label="Mes anterior">
              <Link href={`${basePath}?mes=${moverMes(datos.mes, -1)}`}>
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <span className="min-w-36 px-2 text-center text-sm font-medium capitalize text-foreground">{fmtMes(datos.mes)}</span>
            <Button asChild variant="ghost" size="icon" aria-label="Mes siguiente">
              <Link href={`${basePath}?mes=${moverMes(datos.mes, 1)}`}>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </nav>
          {varios && (
            <Select value={filtro} onValueChange={setFiltro}>
              <SelectTrigger className="w-56" aria-label="Filtrar por profesional">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos los profesionales</SelectItem>
                {datos.profesionales.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="secondary" size="sm" onClick={() => router.refresh()}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Actualizar
          </Button>
        </div>
      </header>

      <section aria-label="Ingresos del mes" className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-5">
        <Kpi etiqueta="Ingresos del mes" valor={fmtGs(total.bruto)} detalle={`${total.sesiones} sesiones confirmadas`} destacado />
        <Kpi etiqueta={esAdmin ? "Comisión Prospera+" : "Comisión plataforma"} valor={fmtGs(total.comision)} detalle="Sobre lo confirmado" />
        <Kpi etiqueta={esAdmin ? "Neto profesionales" : "Tu ingreso neto"} valor={fmtGs(total.neto)} detalle="Bruto menos comisión" />
        <Kpi etiqueta="Tiempo agendado" valor={fmtHoras(total.minutos)} detalle={`${total.canceladas} canceladas`} />
        <Kpi etiqueta="Por confirmar" valor={fmtGs(total.montoPendiente)} detalle={`${total.pendientes} solicitudes pendientes`} />
      </section>

      {profesionalHorarios && (!varios || seleccion) && (
        <EstadoAgenda
          key={`${profesionalHorarios.id}-${profesionalHorarios.activo}`}
          profesional={profesionalHorarios}
          bloques={datos.disponibilidad.filter((b) => b.profesional_id === profesionalHorarios.id).length}
        />
      )}

      <Tabs
        defaultValue={
          !varios && profesionalHorarios && !datos.disponibilidad.some((b) => b.profesional_id === profesionalHorarios.id)
            ? "horarios"
            : "agenda"
        }
        className="flex flex-col gap-4"
      >
        <TabsList className="self-start overflow-x-auto">
          <TabsTrigger value="agenda">Próximas ({proximas.length})</TabsTrigger>
          <TabsTrigger value="mes">Reservas del mes</TabsTrigger>
          {varios && <TabsTrigger value="profesionales">Profesionales</TabsTrigger>}
          <TabsTrigger value="horarios">Horarios</TabsTrigger>
          <TabsTrigger value="ajustes">Ajustes</TabsTrigger>
        </TabsList>

        <TabsContent value="agenda" className="mt-0">
          <ListaReservas
            reservas={proximas}
            nombre={nombre}
            mostrarProfesional={filtro === TODOS && varios}
            vacio="No hay sesiones próximas pendientes ni confirmadas."
          />
        </TabsContent>

        <TabsContent value="mes" className="mt-0 flex flex-col gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
            {[
              [TODOS, "Todas"],
              ["pendiente", "Pendientes"],
              ["confirmada", "Confirmadas"],
              ["completada", "Realizadas"],
              ["cancelada", "Canceladas"],
            ].map(([valor, label]) => (
              <Button key={valor} size="sm" variant={estado === valor ? "default" : "outline"} aria-pressed={estado === valor} onClick={() => setEstado(valor)}>
                {label}
              </Button>
            ))}
          </div>
          <ListaReservas
            reservas={delMes}
            nombre={nombre}
            mostrarProfesional={filtro === TODOS && varios}
            vacio={`Sin reservas en ${fmtMes(datos.mes)} con este filtro.`}
          />
        </TabsContent>

        {varios && (
          <TabsContent value="profesionales" className="mt-0">
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Profesional</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Tarifa</TableHead>
                    <TableHead className="text-right">Sesiones</TableHead>
                    <TableHead className="text-right">Tiempo</TableHead>
                    <TableHead className="text-right">Ingresos</TableHead>
                    <TableHead className="text-right">Comisión</TableHead>
                    <TableHead className="text-right">Neto</TableHead>
                    <TableHead className="text-right">Pendiente</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {metricasPorProfesional.map(({ p, m, bloques }) => (
                    <TableRow key={p.id} className="cursor-pointer" onClick={() => setFiltro(p.id)}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{p.nombre}</span>
                          <span className="text-xs text-muted-foreground">{p.email ?? "Sin correo asignado"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <EstadoProfesional p={p} bloques={bloques} />
                      </TableCell>
                      <TableCell className="text-right font-mono">{fmtGs(p.precio_base)}</TableCell>
                      <TableCell className="text-right font-mono">{m.sesiones}</TableCell>
                      <TableCell className="text-right font-mono">{fmtHoras(m.minutos)}</TableCell>
                      <TableCell className="text-right font-mono">{fmtGs(m.bruto)}</TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground">
                        {fmtGs(m.comision)} ({p.comision_pct}%)
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold">{fmtGs(m.neto)}</TableCell>
                      <TableCell className="text-right font-mono text-amber-700">
                        {m.pendientes ? `${fmtGs(m.montoPendiente)} (${m.pendientes})` : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        )}

        <TabsContent value="horarios" className="mt-0 flex flex-col gap-3">
          {varios && !seleccion && (
            <p className="text-sm text-muted-foreground">Elegí un profesional arriba para editar sus horarios. Mostrando el primero.</p>
          )}
          {profesionalHorarios && (
            <DisponibilidadEditor
              key={`${profesionalHorarios.id}-${profesionalHorarios.duracion_min}`}
              profesional={profesionalHorarios}
              bloquesIniciales={datos.disponibilidad.filter((b) => b.profesional_id === profesionalHorarios.id)}
            />
          )}
        </TabsContent>

        <TabsContent value="ajustes" className="mt-0 flex flex-col gap-3">
          {varios && !seleccion && (
            <p className="text-sm text-muted-foreground">Elegí un profesional arriba para editar sus ajustes. Mostrando el primero.</p>
          )}
          {profesionalHorarios && (
            <AjustesProfesional key={profesionalHorarios.id} profesional={profesionalHorarios} esAdmin={esAdmin} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ListaReservas({
  reservas,
  nombre,
  mostrarProfesional,
  vacio,
}: {
  reservas: ReservaDB[]
  nombre: (id: string) => string
  mostrarProfesional: boolean
  vacio: string
}) {
  if (!reservas.length)
    return <p className="rounded-lg border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">{vacio}</p>
  return (
    <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
      {reservas.map((r) => (
        <ReservaFila key={`${r.id}-${r.estado}-${r.precio}-${r.fecha_hora}`} reserva={r} profesionalNombre={nombre(r.profesional_id)} mostrarProfesional={mostrarProfesional} />
      ))}
    </ul>
  )
}

function EstadoProfesional({ p, bloques }: { p: ProfesionalDB; bloques: number }) {
  if (!p.activo) return <span className="text-xs text-muted-foreground">Agenda cerrada</span>
  if (!bloques) return <span className="text-xs text-amber-700">Sin horarios</span>
  return <span className="text-xs text-emerald-700">Recibiendo reservas</span>
}

function Kpi({ etiqueta, valor, detalle, destacado }: { etiqueta: string; valor: string; detalle: string; destacado?: boolean }) {
  return (
    <div className="flex flex-col gap-1 bg-card p-4">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{etiqueta}</span>
      <span className={destacado ? "font-mono text-2xl font-semibold text-foreground" : "font-mono text-xl font-semibold text-foreground"}>
        {valor}
      </span>
      <span className="text-xs text-muted-foreground">{detalle}</span>
    </div>
  )
}

function sumar(ms: MetricasProfesional[]): MetricasProfesional {
  return ms.reduce(
    (a, m) => ({
      sesiones: a.sesiones + m.sesiones,
      minutos: a.minutos + m.minutos,
      bruto: a.bruto + m.bruto,
      comision: a.comision + m.comision,
      neto: a.neto + m.neto,
      pendientes: a.pendientes + m.pendientes,
      montoPendiente: a.montoPendiente + m.montoPendiente,
      canceladas: a.canceladas + m.canceladas,
    }),
    { sesiones: 0, minutos: 0, bruto: 0, comision: 0, neto: 0, pendientes: 0, montoPendiente: 0, canceladas: 0 },
  )
}
