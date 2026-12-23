import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // /rapor tek başına bir ekran değildir; ilk rapora gider.
  // Güvenlik başlıkları: başka sitenin çerçevesine gömülmeyi, tür tahminini ve
  // gereksiz cihaz izinlerini kapatır. Kamera QR okuyucu için yalnız bu sitede açık.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/rapor", destination: "/rapor/satis", permanent: false },
      // Aralık 2026'daki yeni düzenden önceki İnsan Kaynakları ve SEÇ-G adresleri.
      ...([["/secg", "/ik/personel"], ["/secg/saha", "/saha"], ["/secg/olay", "/ik/olay"], ["/secg/dokuman", "/ik/dokuman"], ["/secg/plan", "/ik/plan"], ["/ik/resmi", "/ik?g=resmi"], ["/ik/maliyet", "/rapor/iscilik"]] as const).map(([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
