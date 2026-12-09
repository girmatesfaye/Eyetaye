import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EYETAYE — Creator Marketing Marketplace",
    short_name: "EYETAYE",
    description:
      "EYETAYE connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#FF2E63",
    icons: [
      {
        src: "/brand/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

