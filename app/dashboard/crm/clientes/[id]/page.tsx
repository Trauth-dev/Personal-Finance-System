import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { ClienteFicha } from "@/components/crm/ficha/cliente-ficha"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function FichaClientePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login")

  const [{ data: cliente }, { data: perfiles }] = await Promise.all([
    supabase
      .from("clientes")
      .select("id, nombre, apellido, telefono, email, ciudad, direccion, empresa, notas, clasificacion, estrellas, estado, created_at")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("perfiles").select("id, tipo").eq("user_id", user.id).in("tipo", ["crm", "empresarial"]),
  ])

  if (!cliente) notFound()
  const perfilCRM = perfiles?.find((p) => p.tipo === "crm")
  if (!perfilCRM) redirect("/dashboard/crm")
  const perfilEmpresarial = perfiles?.find((p) => p.tipo === "empresarial")

  return (
    <ClienteFicha
      cliente={cliente}
      userId={user.id}
      perfilId={perfilCRM.id}
      perfilEmpresarialId={perfilEmpresarial?.id ?? null}
    />
  )
}
