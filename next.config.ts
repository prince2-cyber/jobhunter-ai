import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["openai"],
  // The health route reads the portfolio from disk, so ship it with that
  // serverless function. Vercel does not copy public/ into function bundles.
  outputFileTracingIncludes: {
    "/api/health": ["./public/portfolio/PORTFOLIO.pdf"],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
