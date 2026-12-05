"use client"

import { useEffect, useState } from "react"
import { Bell, BellOff, BellRing, Loader2, Share } from "lucide-react"
import { Button } from "@/components/ui/button"

type Estado = "cargando" | "no-soportado" | "ios-instalar" | "denegado" | "inactivo" | "activo"

const base64ABytes = (base64: string) => {
  const relleno = "=".repeat((4 - (base64.length % 4)) % 4)
  const crudo = atob((base64 + relleno).replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(crudo, (c) => c.charCodeAt(0))
}

const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
const esAppInstalada = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const guardarEnServidor = (sub: PushSubscription) =>
  fetch("/api/push/suscripcion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  })

export function RecordatoriosPush() {
  const [estado, setEstado] = useState<Estado>("cargando")
  const [procesando, setProcesando] = useState(false)
  const [mensaje, setMensaje] = useState<string | null>(null)

  useEffect(() => {
    const soportaPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
    if (!soportaPush) {
      setEstado(esIOS() && !esAppInstalada() ? "ios-instalar" : "no-soportado")
      return
    }
    if (Notification.permission === "denied") {
      setEstado("denegado")
      return
    }
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub && Notification.permission === "granted") {
          setEstado("activo")
          // Mantiene el dispositivo vinculado a la cuenta con sesión abierta.
          void guardarEnServidor(sub)
        } else {
          setEstado("inactivo")
        }
      })
      .catch(() => setEstado("no-soportado"))
  }, [])

  const activar = async () => {
    setProcesando(true)
    setMensaje(null)
    try {
      const permiso = await Notification.requestPermission()
      if (permiso !== "granted") {
        setEstado(permiso === "denied" ? "denegado" : "inactivo")
        return
      }
      const reg = await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
      const { publicKey } = (await fetch("/api/push/clave").then((r) => r.json())) as { publicKey: string }
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ABytes(publicKey) }))
      const res = await guardarEnServidor(sub)
      if (!res.ok) throw new Error("No se pudo guardar la suscripción")
      setEstado("activo")
      setMensaje("Listo. Te avisaremos a la hora de cada tarea.")
    } catch (error) {
      console.error("Error activando recordatorios:", error)
      setMensaje("No pudimos activar los avisos. Probá de nuevo.")
    } finally {
      setProcesando(false)
    }
  }

  const desactivar = async () => {
    setProcesando(true)
    setMensaje(null)
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js")
      const sub = await reg?.pushManager.getSubscription()
      if (sub) {
        await fetch("/api/push/suscripcion", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
        await sub.unsubscribe()
      }
      setEstado("inactivo")
    } finally {
      setProcesando(false)
    }
  }

  const probar = async () => {
    setProcesando(true)
    setMensaje(null)
    try {
      const res = await fetch("/api/push/prueba", { method: "POST" })
      const data = (await res.json()) as { enviadas?: number }
      setMensaje(data.enviadas ? "Enviamos un aviso de prueba a tus dispositivos." : "No encontramos dispositivos activos.")
    } finally {
      setProcesando(false)
    }
  }

  if (estado === "cargando") return null

  const textos: Record<Exclude<Estado, "cargando">, { titulo: string; detalle: string }> = {
    activo: {
      titulo: "Recordatorios activos en este dispositivo",
      detalle: "Recibís un aviso a la hora de tus tareas programadas y pendientes (hora de Paraguay).",
    },
    inactivo: {
      titulo: "Activá los recordatorios",
      detalle: "Recibí avisos en tu celular y en la compu a la hora de cada tarea, aunque no tengas la app abierta.",
    },
    denegado: {
      titulo: "Las notificaciones están bloqueadas",
      detalle: "Habilitalas desde la configuración del navegador para este sitio y recargá la página.",
    },
    "ios-instalar": {
      titulo: "En iPhone, agregá Prospera+ a tu inicio",
      detalle: "Abrí el sitio en Safari, tocá Compartir y luego \"Agregar a inicio\". Desde ese ícono podés activar los avisos.",
    },
    "no-soportado": {
      titulo: "Este navegador no admite notificaciones",
      detalle: "Probá desde Chrome, Edge, Firefox o Safari actualizado.",
    },
  }

  const { titulo, detalle } = textos[estado]
  const Icono = estado === "activo" ? BellRing : estado === "ios-instalar" ? Share : estado === "inactivo" ? Bell : BellOff

  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-3 rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            estado === "activo" ? "bg-cyan-500/20 text-cyan-400" : "bg-muted text-muted-foreground"
          }`}
        >
          <Icono className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-semibold text-foreground">{titulo}</p>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{mensaje ?? detalle}</p>
        </div>
      </div>

      {(estado === "activo" || estado === "inactivo") && (
        <div className="flex shrink-0 flex-wrap gap-2">
          {estado === "inactivo" ? (
            <Button onClick={activar} disabled={procesando} className="w-full bg-cyan-600 text-white hover:bg-cyan-700 sm:w-auto">
              {procesando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Bell className="h-4 w-4" aria-hidden="true" />}
              Activar avisos
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={probar} disabled={procesando} className="flex-1 sm:flex-none">
                {procesando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Enviar prueba
              </Button>
              <Button variant="ghost" size="sm" onClick={desactivar} disabled={procesando} className="flex-1 text-muted-foreground sm:flex-none">
                Desactivar
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
