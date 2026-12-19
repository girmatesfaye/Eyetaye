import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Eyetaye — Creator Marketing Marketplace",
    short_name: "Eyetaye",
    description:
      "Eyetaye connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F1E9",
    theme_color: "#0F3D3E",
    icons: [
      {
        src: "/brand/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

