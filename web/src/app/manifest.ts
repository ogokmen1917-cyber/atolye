// Telefona ve bilgisayara uygulama olarak kurulabilmesi için: ad, simge ve açılış ekranı.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Atölye · Osmanlı Reklam",
    short_name: "Atölye",
    description: "Osmanlı Reklam iş takip sistemi",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F4F1",
    theme_color: "#232B31",
    lang: "tr",
    icons: [
      { src: "/simge-192.png", sizes: "192x192", type: "image/png" },
      { src: "/simge-512.png", sizes: "512x512", type: "image/png" },
      { src: "/simge-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
