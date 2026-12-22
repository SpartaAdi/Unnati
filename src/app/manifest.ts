import type { MetadataRoute } from "next";
import { TOKENS } from "@/lib/tokens";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Unnati",
    short_name: "Unnati",
    description: "Steady inner evolution",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: TOKENS.light.ground,
    theme_color: TOKENS.light.sky,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
