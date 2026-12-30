"use server"

import { revalidatePath } from "next/cache"
import { createAdminClient } from "@/lib/supabase/admin"
import { obtenerAcceso, puedeGestionar } from "@/lib/asesorias/acceso"
import { haySolapamiento, turnosLibres } from "@/lib/asesorias/servicio"
import { aInstante, aMinutos, esFecha, esHora } from "@/lib/asesorias/tiempo"
import {
  esModalidadBloque,
  esModalidadSesion,
  type ModalidadBloque,
  type ModalidadSesion,
  type Resultado,
} from "@/lib/asesorias/tipos"
import { AREAS } from "@/lib/asesoramiento/areas-config"

const MAX_PENDIENTES_POR_CLIENTE = 3
const MAX_PRECIO = 100_000_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function error(e: unknown): Resultado {
  return { ok: false, error: e instanceof Error ? e.message : "Error inesperado" }
}

function revalidar() {
  revalidatePath("/admin/asesorias")
  revalidatePath("/profesional")
}

function texto(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null
  const t = v.trim().slice(0, max)
  return t || null
}

function precioValido(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_PRECIO
}

function buscarConfig(profesionalId: string) {
  for (const area of AREAS) {
    const p = area.profesionales.find((x) => x.id === profesionalId)
    if (p && area.activa) return { area, profesional: p }
  }
  return null
}

// ---------- Cliente ----------

export async function obtenerTurnosLibres(
  profesionalId: string,
  fecha: string,
  modalidad: ModalidadSesion,
): Promise<string[]> {
  const { user } = await obtenerAcceso()
  if (!user || typeof profesionalId !== "string" || !esFecha(fecha) || !esModalidadSesion(modalidad)) return []
  return turnosLibres(createAdminClient(), profesionalId, fecha, modalidad)
}

export interface SolicitudReserva {
  profesionalId: string
  servicioId: string
  temas: string[]
  modalidad: "online" | "presencial"
  fecha: string
  hora: string
  primeraSesion: boolean
  telefono: string
  notas: string
}

export async function crearReserva(input: SolicitudReserva): Promise<Resultado> {
  try {
    const { user } = await obtenerAcceso()
    if (!user) return { ok: false, error: "Iniciá sesión para reservar" }

    const config = buscarConfig(String(input?.profesionalId))
    if (!config) return { ok: false, error: "Profesional inválido" }
    const { area, profesional } = config
    if (!area.servicios.some((s) => s.id === input.servicioId)) return { ok: false, error: "Servicio inválido" }
    if (!esModalidadSesion(input.modalidad)) return { ok: false, error: "Modalidad inválida" }
    if (!esFecha(input.fecha) || !esHora(input.hora)) return { ok: false, error: "Fecha u hora inválida" }
    const temas = Array.isArray(input.temas)
      ? [...new Set(input.temas.filter((t) => area.temas.some((x) => x.id === t)))]
      : []

    const db = createAdminClient()
    const { data: prof } = await db
      .from("asesoria_profesionales")
      .select("id, precio_base, duracion_min, activo")
      .eq("id", profesional.id)
      .maybeSingle()
    if (!prof?.activo) return { ok: false, error: "Este profesional todavía no recibe reservas" }

    const libres = await turnosLibres(db, prof.id, input.fecha, input.modalidad)
    if (!libres.includes(input.hora))
      return { ok: false, error: "Ese horario ya no está disponible en esta modalidad. Elegí otro." }

    const { count } = await db
      .from("asesoria_reservas")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("estado", "pendiente")
      .gte("fecha_hora", new Date().toISOString())
    if ((count ?? 0) >= MAX_PENDIENTES_POR_CLIENTE)
      return { ok: false, error: "Ya tenés varias reservas pendientes. Esperá la confirmación del profesional." }

    const { data: perfil } = await db
      .from("profiles")
      .select("nombre_completo, telefono, codigo_telefono")
      .eq("id", user.id)
      .maybeSingle()
    const telefonoPerfil = perfil?.telefono ? `${perfil.codigo_telefono ?? ""}${perfil.telefono}` : null
    const telefono = texto(input.telefono, 30) ?? telefonoPerfil
    if (!telefono || telefono.replace(/\D/g, "").length < 6)
      return { ok: false, error: "Ingresá un número de WhatsApp para que el profesional te contacte" }

    const { error: err } = await db.from("asesoria_reservas").insert({
      profesional_id: prof.id,
      user_id: user.id,
      cliente_nombre: texto(perfil?.nombre_completo, 120) ?? user.email.split("@")[0],
      cliente_email: user.email,
      cliente_telefono: telefono,
      area: area.id,
      servicio: area.servicios.find((s) => s.id === input.servicioId)?.label ?? null,
      temas,
      modalidad: input.modalidad,
      fecha_hora: aInstante(input.fecha, input.hora).toISOString(),
      duracion_min: prof.duracion_min,
      primera_sesion: Boolean(input.primeraSesion),
      precio: Number(prof.precio_base),
      notas_cliente: texto(input.notas, 500),
    })
    if (err) {
      if (err.code === "23505") return { ok: false, error: "Ese horario acaba de ocuparse. Elegí otro." }
      return { ok: false, error: "No se pudo registrar la reserva" }
    }
    revalidar()
    return { ok: true, mensaje: "Reserva enviada. El profesional te confirmará por WhatsApp." }
  } catch (e) {
    return error(e)
  }
}

// ---------- Profesional / admin ----------

async function reservaGestionable(id: string) {
  if (!UUID.test(id)) throw new Error("Reserva inválida")
  const acceso = await obtenerAcceso()
  if (!acceso.user) throw new Error("No autorizado")
  const db = createAdminClient()
  const { data } = await db.from("asesoria_reservas").select("*").eq("id", id).maybeSingle()
  if (!data || !puedeGestionar(acceso, data.profesional_id)) throw new Error("No autorizado")
  return { db, reserva: data, acceso }
}

export async function confirmarReserva(id: string): Promise<Resultado> {
  try {
    const { db, reserva } = await reservaGestionable(id)
    if (reserva.estado !== "pendiente") return { ok: false, error: "Sólo se pueden confirmar reservas pendientes" }
    const { error: err } = await db
      .from("asesoria_reservas")
      .update({ estado: "confirmada", confirmada_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("estado", "pendiente")
    if (err) return { ok: false, error: "No se pudo confirmar" }
    revalidar()
    return { ok: true, mensaje: "Reserva confirmada" }
  } catch (e) {
    return error(e)
  }
}

export async function completarReserva(id: string): Promise<Resultado> {
  try {
    const { db, reserva } = await reservaGestionable(id)
    if (reserva.estado !== "confirmada") return { ok: false, error: "Primero confirmá la reserva" }
    const { error: err } = await db
      .from("asesoria_reservas")
      .update({ estado: "completada", updated_at: new Date().toISOString() })
      .eq("id", id)
    if (err) return { ok: false, error: "No se pudo actualizar" }
    revalidar()
    return { ok: true, mensaje: "Sesión marcada como realizada" }
  } catch (e) {
    return error(e)
  }
}

export async function cancelarReserva(id: string, motivo: string): Promise<Resultado> {
  try {
    const { db, reserva, acceso } = await reservaGestionable(id)
    if (reserva.estado === "cancelada" || reserva.estado === "completada")
      return { ok: false, error: "Esta reserva ya no se puede cancelar" }
    const motivoLimpio = texto(motivo, 300)
    if (!motivoLimpio || motivoLimpio.length < 3) return { ok: false, error: "Indicá un motivo" }
    const esProfesional = acceso.profesionalIds.includes(reserva.profesional_id) && !acceso.admin
    const { error: err } = await db
      .from("asesoria_reservas")
      .update({
        estado: "cancelada",
        motivo_cancelacion: motivoLimpio,
        cancelada_por: esProfesional ? "profesional" : "admin",
        cancelada_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
    if (err) return { ok: false, error: "No se pudo cancelar" }
    revalidar()
    return { ok: true, mensaje: "Reserva cancelada" }
  } catch (e) {
    return error(e)
  }
}

export interface EdicionReserva {
  precio: number
  fecha: string
  hora: string
  modalidad: "online" | "presencial"
  notas: string
}

export async function editarReserva(id: string, cambios: EdicionReserva): Promise<Resultado> {
  try {
    const { db, reserva } = await reservaGestionable(id)
    if (reserva.estado === "cancelada") return { ok: false, error: "No se puede editar una reserva cancelada" }
    if (!precioValido(cambios?.precio)) return { ok: false, error: "Monto inválido" }
    if (cambios.modalidad !== "online" && cambios.modalidad !== "presencial")
      return { ok: false, error: "Modalidad inválida" }

    const actualizacion: Record<string, unknown> = {
      precio: cambios.precio,
      modalidad: cambios.modalidad,
      notas_profesional: texto(cambios.notas, 1000),
      updated_at: new Date().toISOString(),
    }

    if (reserva.estado !== "completada") {
      if (!esFecha(cambios.fecha) || !esHora(cambios.hora)) return { ok: false, error: "Fecha u hora inválida" }
      const inicio = aInstante(cambios.fecha, cambios.hora)
      if (inicio.getTime() !== new Date(reserva.fecha_hora).getTime()) {
        if (inicio.getTime() < Date.now()) return { ok: false, error: "La nueva fecha ya pasó" }
        if (await haySolapamiento(db, reserva.profesional_id, inicio, reserva.duracion_min, id))
          return { ok: false, error: "Ese horario se superpone con otra reserva" }
        actualizacion.fecha_hora = inicio.toISOString()
      }
    }

    const { error: err } = await db.from("asesoria_reservas").update(actualizacion).eq("id", id)
    if (err) {
      if (err.code === "23505") return { ok: false, error: "Ese horario ya está ocupado" }
      return { ok: false, error: "No se pudo guardar" }
    }
    revalidar()
    return { ok: true, mensaje: "Reserva actualizada" }
  } catch (e) {
    return error(e)
  }
}

export async function guardarDisponibilidad(
  profesionalId: string,
  bloques: { dia_semana: number; hora_inicio: string; hora_fin: string; modalidad: ModalidadBloque }[],
): Promise<Resultado> {
  try {
    const acceso = await obtenerAcceso()
    if (!acceso.user || !puedeGestionar(acceso, profesionalId)) return { ok: false, error: "No autorizado" }
    if (!Array.isArray(bloques) || bloques.length > 70) return { ok: false, error: "Demasiados bloques" }

    const limpios = bloques.map((b) => ({
      profesional_id: profesionalId,
      dia_semana: b?.dia_semana,
      hora_inicio: b?.hora_inicio,
      hora_fin: b?.hora_fin,
      modalidad: b?.modalidad,
    }))
    for (const b of limpios) {
      if (!Number.isInteger(b.dia_semana) || b.dia_semana < 0 || b.dia_semana > 6)
        return { ok: false, error: "Día inválido" }
      if (!esModalidadBloque(b.modalidad)) return { ok: false, error: "Elegí si cada bloque es online o presencial" }
      if (!esHora(b.hora_inicio) || !esHora(b.hora_fin) || aMinutos(b.hora_fin) <= aMinutos(b.hora_inicio))
        return { ok: false, error: "Revisá los horarios: la hora de fin debe ser posterior al inicio" }
    }
    for (let d = 0; d < 7; d++) {
      const delDia = limpios.filter((b) => b.dia_semana === d).sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
      for (let i = 1; i < delDia.length; i++)
        if (aMinutos(delDia[i].hora_inicio) < aMinutos(delDia[i - 1].hora_fin))
          return { ok: false, error: "Hay bloques superpuestos en el mismo día" }
    }

    const db = createAdminClient()
    const { error: errDel } = await db.from("asesoria_disponibilidad").delete().eq("profesional_id", profesionalId)
    if (errDel) return { ok: false, error: "No se pudo guardar" }
    if (limpios.length) {
      const { error: errIns } = await db.from("asesoria_disponibilidad").insert(limpios)
      if (errIns) return { ok: false, error: "No se pudo guardar" }
    }
    revalidar()
    revalidatePath("/dashboard/personal/asesoramiento")
    return { ok: true, mensaje: "Horarios guardados" }
  } catch (e) {
    return error(e)
  }
}

/** El profesional (o un admin) abre o cierra su agenda para reservas de clientes. */
export async function cambiarAgendaAbierta(profesionalId: string, abierta: boolean): Promise<Resultado> {
  try {
    const acceso = await obtenerAcceso()
    if (!acceso.user || !puedeGestionar(acceso, profesionalId)) return { ok: false, error: "No autorizado" }
    if (typeof abierta !== "boolean") return { ok: false, error: "Valor inválido" }

    const db = createAdminClient()
    if (abierta) {
      const { count } = await db
        .from("asesoria_disponibilidad")
        .select("id", { count: "exact", head: true })
        .eq("profesional_id", profesionalId)
      if (!count) return { ok: false, error: "Primero cargá y guardá al menos un horario" }
    }

    const { error: err } = await db
      .from("asesoria_profesionales")
      .update({ activo: abierta, updated_at: new Date().toISOString() })
      .eq("id", profesionalId)
    if (err) return { ok: false, error: "No se pudo actualizar" }
    revalidar()
    revalidatePath("/dashboard/personal/asesoramiento")
    return {
      ok: true,
      mensaje: abierta ? "Agenda abierta: los clientes ya pueden reservar" : "Agenda cerrada: no recibirás reservas nuevas",
    }
  } catch (e) {
    return error(e)
  }
}

export async function guardarAjustesProfesional(
  profesionalId: string,
  ajustes: { precio_base: number; duracion_min: number; telefono: string },
): Promise<Resultado> {
  try {
    const acceso = await obtenerAcceso()
    if (!acceso.user || !puedeGestionar(acceso, profesionalId)) return { ok: false, error: "No autorizado" }
    if (!precioValido(ajustes?.precio_base)) return { ok: false, error: "Precio inválido" }
    if (!Number.isInteger(ajustes.duracion_min) || ajustes.duracion_min < 15 || ajustes.duracion_min > 240)
      return { ok: false, error: "Duración inválida (15 a 240 minutos)" }

    const { error: err } = await createAdminClient()
      .from("asesoria_profesionales")
      .update({
        precio_base: ajustes.precio_base,
        duracion_min: ajustes.duracion_min,
        telefono: texto(ajustes.telefono, 30),
        updated_at: new Date().toISOString(),
      })
      .eq("id", profesionalId)
    if (err) return { ok: false, error: "No se pudo guardar" }
    revalidar()
    revalidatePath("/dashboard/personal/asesoramiento")
    return { ok: true, mensaje: "Ajustes guardados" }
  } catch (e) {
    return error(e)
  }
}

// ---------- Sólo admin ----------

export async function actualizarProfesionalAdmin(
  profesionalId: string,
  datos: { email: string; comision_pct: number; activo: boolean },
): Promise<Resultado> {
  try {
    const acceso = await obtenerAcceso()
    if (!acceso.admin) return { ok: false, error: "No autorizado" }
    const email = texto(datos?.email, 200)?.toLowerCase() ?? null
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Correo inválido" }
    if (typeof datos.comision_pct !== "number" || datos.comision_pct < 0 || datos.comision_pct > 100)
      return { ok: false, error: "Comisión inválida (0 a 100)" }

    const db = createAdminClient()
    const { error: err } = await db
      .from("asesoria_profesionales")
      .update({
        email,
        comision_pct: Math.round(datos.comision_pct * 100) / 100,
        activo: Boolean(datos.activo),
        updated_at: new Date().toISOString(),
      })
      .eq("id", profesionalId)
    if (err) {
      if (err.code === "23505") return { ok: false, error: "Ese correo ya está asignado a otro profesional" }
      return { ok: false, error: "No se pudo guardar" }
    }
    await db.from("admin_auditoria").insert({
      admin_id: acceso.user!.id,
      admin_email: acceso.user!.email,
      usuario_id: null,
      usuario_email: email,
      accion: "profesional_actualizado",
      detalle: { profesional_id: profesionalId, comision_pct: datos.comision_pct, activo: datos.activo },
    })
    revalidar()
    revalidatePath("/dashboard/personal/asesoramiento")
    return { ok: true, mensaje: "Profesional actualizado" }
  } catch (e) {
    return error(e)
  }
}
