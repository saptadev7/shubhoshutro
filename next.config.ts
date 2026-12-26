import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const cspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://accounts.google.com https://challenges.cloudflare.com",
  "frame-src 'self' https://challenges.cloudflare.com https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy", value: cspDirectives },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      { source: "/search", destination: "/discover", permanent: true },
      { source: "/chats", destination: "/messages", permanent: true },
      { source: "/chats/:id", destination: "/messages/:id", permanent: true },
      { source: "/me", destination: "/profile", permanent: true },
      { source: "/me/edit", destination: "/profile/edit", permanent: true },
      { source: "/me/preferences", destination: "/profile/preferences", permanent: true },
      { source: "/me/biodata", destination: "/profile/biodata", permanent: true },
      { source: "/me/recent", destination: "/profile/recently-viewed", permanent: true },
      { source: "/me/privacy", destination: "/settings/privacy", permanent: true },
      { source: "/me/settings", destination: "/settings", permanent: true },
      { source: "/manage/:id/edit", destination: "/family/members/:id/edit", permanent: true },
      { source: "/manage/:id/shortlist", destination: "/family/members/:id/shortlist", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
