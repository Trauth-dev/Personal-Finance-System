import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { obtenerAcceso } from "@/lib/asesorias/acceso"
import { getDatosPanel } from "@/lib/asesorias/datos"
import { esMes, mesActual } from "@/lib/asesorias/tiempo"
import { PanelAsesorias } from "@/components/asesorias/panel-asesorias"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Asesorías · Administración | Prospera+",
  robots: { index: false, follow: false },
}

export default async function AdminAsesoriasPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const acceso = await obtenerAcceso()
  if (!acceso.user) redirect("/auth/login?next=/admin/asesorias")
  if (!acceso.admin) redirect(acceso.profesionalIds.length ? "/profesional" : "/dashboard")

  const { mes } = await searchParams
  const datos = await getDatosPanel(acceso.profesionalIds, esMes(mes) ? mes : mesActual())

  return (
    <main className="min-h-screen bg-background">
      <PanelAsesorias datos={datos} esAdmin email={acceso.user.email} basePath="/admin/asesorias" />
    </main>
  )
}
