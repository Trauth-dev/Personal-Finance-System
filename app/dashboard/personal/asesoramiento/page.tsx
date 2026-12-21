import { Suspense } from "react"
import { DashboardHeader } from "@/components/dashboard-header"
import { redirect } from "next/navigation"
import { AsesoramientoClient } from "@/components/asesoramiento/asesoramiento-client"
import { obtenerAcceso } from "@/lib/asesorias/acceso"
import { getProfesionalesActivos } from "@/lib/asesorias/datos"

export default async function AsesoramientoPage() {
  const acceso = await obtenerAcceso()
  if (!acceso.user) {
    redirect("/auth/login")
  }

  const activos = await getProfesionalesActivos()
  const panelHref = acceso.admin ? "/admin/asesorias" : acceso.profesionalIds.length ? "/profesional" : null

  return (
    <div className="min-h-screen bg-slate-50">
      <DashboardHeader title="Asesoramiento" description="Agendá sesiones con profesionales" />
      <Suspense fallback={<div className="container mx-auto px-4 py-6 text-slate-400">Cargando…</div>}>
        <AsesoramientoClient activos={activos} panelHref={panelHref} />
      </Suspense>
    </div>
  )
}
