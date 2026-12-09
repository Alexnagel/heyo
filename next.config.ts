import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Let phones on the LAN use the dev server (hot reload) when opened via this machine's IP.
  allowedDevOrigins: ["192.168.0.97", "192.168.0.*"],
  experimental: { optimizePackageImports: ["@mantine/core", "@mantine/hooks", "@tabler/icons-react"] },
};

export default nextConfig;
