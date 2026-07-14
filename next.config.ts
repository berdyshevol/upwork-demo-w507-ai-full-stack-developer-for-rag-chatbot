import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Pin the workspace root to this app — there are lockfiles higher up the tree.
  turbopack: { root: __dirname },
};

export default nextConfig;
