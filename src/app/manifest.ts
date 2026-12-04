import type { MetadataRoute } from "next";

/** Phase 25: installable web app manifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KVL AUTO STUDIO",
    short_name: "KVL Studio",
    description: "Light-luxury automotive engineering studio: 3D customizer, dashboards and simulators. Simulated data only.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F4F3EF",
    theme_color: "#20252A",
    lang: "en",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
