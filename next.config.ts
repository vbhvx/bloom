import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    // The landing page is the front door; its buttons open /dashboard.
    // The standard public pages are static siblings of the landing, served at clean URLs.
    // (/explore is the app's own investment discovery page.)
    const pages = ["pricing", "docs", "about", "contact"].map((page) => ({
      source: `/${page}`,
      destination: `/landing/${page}.html`,
    }));
    return { beforeFiles: [{ source: "/", destination: "/landing/index.html" }, ...pages] };
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;

