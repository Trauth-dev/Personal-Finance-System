import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { VentaRapida } from "@/components/empresarial/venta-rapida"

export default async function VentaRapidaPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login")

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">Venta rápida</h1>
        <p className="text-muted-foreground">Elegí los productos y cobrá. El stock y la caja se actualizan solos.</p>
      </div>
      <VentaRapida />
    </div>
  )
}
