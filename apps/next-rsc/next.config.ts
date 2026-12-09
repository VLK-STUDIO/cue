import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@vlkoss/cue", "@vlkoss/cue-core"],
  webpack: (config) => {
    // Package source imports `./create-cue.js`, which is `create-cue.tsx`.
    config.resolve.extensionAlias = {
      ".js": [".tsx", ".ts", ".js"],
      ".jsx": [".tsx", ".jsx"],
    };
    return config;
  },
};

export default nextConfig;
