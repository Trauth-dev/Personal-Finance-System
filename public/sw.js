self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: "Prospera+", body: event.data ? event.data.text() : "" }
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "Prospera+", {
      body: data.body || "",
      icon: "/prospera-icon.png",
      // Android pinta el badge solo con su canal alfa: tiene que ser una silueta blanca sobre fondo transparente.
      badge: "/prospera-badge.png",
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/dashboard/personal/metas" },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const destino = new URL(event.notification.data?.url || "/dashboard", self.location.origin).href

  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
      const ventana = ventanas.find((v) => v.url.startsWith(self.location.origin) && "focus" in v)
      if (!ventana) return self.clients.openWindow(destino)
      try {
        const enfocada = await ventana.focus()
        // navigate() solo funciona en pestañas que este service worker ya controla.
        if (enfocada.url !== destino) await enfocada.navigate(destino)
      } catch {
        await self.clients.openWindow(destino)
      }
    })(),
  )
})
