// AtOlye: telefona bildirim. Yalnız bildirimi gösterir ve dokununca ilgili ekranı açar; sayfa önbelleği tutmaz.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { b: e.data ? e.data.text() : "" }; }
  const yol = typeof d.yol === "string" && d.yol.startsWith("/") && !d.yol.startsWith("//") ? d.yol : "/mesaj";
  e.waitUntil(self.registration.showNotification(d.t || "AtOlye", {
    body: d.b || "", icon: "/simge-192.png", badge: "/simge-192.png", tag: d.id ? "b" + d.id : undefined, data: { yol },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const yol = (e.notification.data && e.notification.data.yol) || "/mesaj";
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of L) { if ("focus" in c) { await c.focus(); if ("navigate" in c) await c.navigate(yol).catch(() => {}); return; } }
    await self.clients.openWindow(yol);
  })());
});
