import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,

  // Route-level client-side router cache: caches navigated routes on the client
  // so switching tabs/pages is instantaneous without re-evaluating or re-fetching
  experimental: {
    staleTimes: {
      dynamic: 60, // Cache dynamic routes for 60s
      static: 300, // Cache static segments for 5 minutes
    },
  },

  // In development, prevents Next.js from disposing compiled pages from memory
  onDemandEntries: {
    maxInactiveAge: 60 * 60 * 1000, // 1 hour memory retention
    pagesBufferLength: 20, // Keep 20 pages hot in memory
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
