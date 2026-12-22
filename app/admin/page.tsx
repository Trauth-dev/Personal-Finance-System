import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { obtenerAdmin } from "@/lib/admin/auth"
import { getDatosAdmin } from "@/lib/admin/datos"
import { getResumenIA } from "@/lib/admin/ia"
import { AdminPanel } from "@/components/admin/admin-panel"
import { getPagosBancardAdmin } from "@/lib/bancard/admin-datos"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Administración | Prospera+",
  robots: { index: false, follow: false },
}

export default async function AdminPage() {
  const { usuario, autenticado } = await obtenerAdmin()
  if (!autenticado) redirect("/auth/login?next=/admin")
  if (!usuario) redirect("/dashboard")

  const [datos, ia, pagosBancard] = await Promise.all([getDatosAdmin(), getResumenIA(), getPagosBancardAdmin()])

  return (
    <main className="min-h-screen bg-background">
      <AdminPanel datos={datos} ia={ia} pagosBancard={pagosBancard} adminEmail={usuario.email} />
    </main>
  )
}
