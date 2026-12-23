import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The first version's addresses. An installed app or an old reminder may still open them.
  redirects: async () =>
    Object.entries({
      "/blueprint": "/growth",
      "/trends": "/growth",
      "/me/reminders": "/me",
      "/calm": "/today",
      "/login": "/today",
      "/onboarding": "/today",
      "/tour": "/today",
    }).map(([source, destination]) => ({ source, destination, permanent: false })),
};

export default nextConfig;
