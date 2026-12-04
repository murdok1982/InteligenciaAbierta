import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Emit a self-contained server bundle for a slim Docker runtime image.
  output: "standalone",
  experimental: {
    // Do not let an agent-driven build fail on advisory metadata; dependency
    // security is enforced by `npm audit` in CI instead.
    agentUpgrade: false,
  },
};

export default nextConfig;
