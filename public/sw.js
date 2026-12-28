// Hanya untuk halaman internet terputus. Halaman lain tidak pernah disimpan,
// supaya lowongan yang sudah tutup tidak tampil lagi dari simpanan lama.
const offlinePage = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open("offline")
      .then((cache) =>
        cache.add(new Request(offlinePage, { cache: "reload" })),
      ),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(offlinePage)),
  );
});
