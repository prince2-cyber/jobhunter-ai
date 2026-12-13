import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["openai"],
  // These routes read the portfolio from disk, so ship it with each
  // serverless function. Vercel does not copy public/ into function bundles.
  outputFileTracingIncludes: {
    "/api/health": ["./public/portfolio/PORTFOLIO.pdf"],
    "/api/cron/daily": ["./public/portfolio/PORTFOLIO.pdf"],
    "/api/automation/run": ["./public/portfolio/PORTFOLIO.pdf"],
    // These pages show whether the portfolio is present.
    "/profile": ["./public/portfolio/PORTFOLIO.pdf"],
    "/automation": ["./public/portfolio/PORTFOLIO.pdf"],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
