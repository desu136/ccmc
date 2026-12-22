import os from "node:os";
import path from "node:path";
import type { NextConfig } from "next";

function getLocalLanDevOrigins(): string[] {
  const origins = new Set<string>();

  const extra = process.env.ALLOWED_DEV_ORIGINS?.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (extra) {
    for (const entry of extra) {
      origins.add(entry);
    }
  }

  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === "IPv4" && !info.internal) {
        origins.add(info.address);
      }
    }
  }

  return Array.from(origins);
}

const backendInternalUrl = (
  process.env.BACKEND_INTERNAL_URL?.trim() || "http://127.0.0.1:4000"
).replace(/\/+$/, "");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  ...(process.env.NODE_ENV === "production"
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ["@cafeteria/contracts"],
  ...(process.env.NODE_ENV !== "production" ? { allowedDevOrigins: getLocalLanDevOrigins() } : {}),
  turbopack: {
    root: path.resolve(import.meta.dirname, ".."),
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendInternalUrl}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
