import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AAKAR 2027 Expo Navigator",
    short_name: "AAKAR Nav",
    description: "Find stalls, get directions and walk the AAKAR 2027 expo in 3D.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3efe6",
    theme_color: "#17152b",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
