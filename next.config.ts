import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    // Signed-out visitors see the static landing page at "/" and the public Explore page at "/explore" without the
    // URL changing; signed-in visitors reach the app routes (/ redirects to the dashboard, /explore is the in-app page).
    // Pricing, About, Contact and Docs are static siblings of the landing, served at clean URLs for everyone.
    const signedOut = [{ type: "cookie" as const, key: "bloom_token" }];
    const pages = ["pricing", "docs", "about", "contact"].map((page) => ({
      source: `/${page}`,
      destination: `/landing/${page}.html`,
    }));
    return {
      beforeFiles: [
        { source: "/", missing: signedOut, destination: "/landing/index.html" },
        { source: "/explore", missing: signedOut, destination: "/landing/explore.html" },
        ...pages,
      ],
    };
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
