# AtOlye 2.0

Osmanlı Reklam iş takip sistemi (2.0). Canlı AtOlye 1.x bu depoda değildir.

- `web/` — Next.js (SSR) + shadcn/ui ön yüz. Netlify: `atolye2-next`. Satış modülü tamam: İş Listesi, Yeni Kayıt, Sipariş Detay, Survey, Hakediş, Müşteri ve İstasyonlar. Testler: `web/test/README.md`.
- `site/public/` — Eski vanilla JS test sitesi (prototip, tasarım ve akış referansı). Netlify: `atolye2-test`.
- Veritabanı: Supabase, `v2` şeması. Kurallar (RLS, rol kontrollü fonksiyonlar) veritabanındadır.

Gizli (service) anahtar depoda ve kodda yoktur; yalnızca herkese açık (publishable) anahtar kullanılır.
