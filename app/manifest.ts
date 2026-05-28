import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Typica Cafe POS",
    short_name: "Typica POS",
    description: "POS moderno para cafeteria con notas de venta e impresion termica Bluetooth.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
    background_color: "#0b1a33",
    theme_color: "#0b1a33",
    lang: "es-PE",
    orientation: "portrait",
    categories: ["business", "productivity", "food"],
    prefer_related_applications: false,
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable"
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png"
      }
    ]
  };
}
