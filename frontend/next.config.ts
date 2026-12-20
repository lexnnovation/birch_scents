import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker runtime image copies only .next/standalone (CLAUDE.md §13).
  output: "standalone",
  // Next.js dev server blocks cross-origin requests to dev assets by default.
  // Testing on a phone over LAN needs the dev machine's LAN IP allow-listed,
  // otherwise the client JS bundle fails to load and hydration never runs —
  // links still work (plain SSR'd anchors) but every onClick-driven button
  // (hamburger, search, cart) stays inert. Both of the dev machine's regular
  // LAN IPs are listed so switching networks doesn't silently reintroduce
  // this — add a third here if another one shows up.
  allowedDevOrigins: ["192.168.0.129", "192.168.0.171"],
  poweredByHeader: false,
  // /promotions/birch-trio is the Birch Trio's own product page, so the
  // promotion opens straight on its scent menus.
  async rewrites() {
    return [{ source: "/promotions/birch-trio", destination: "/products/birch-trio" }];
  },
  // Temporary, so a page listing several combos can come back later.
  async redirects() {
    return ["/promotions/trio", "/promotions/birch-combos"].map((source) => ({
      source,
      destination: "/promotions/birch-trio",
      permanent: false,
    }));
  },
  // Baseline security headers. No CSP yet: Paystack's redirect and the
  // Supabase/Google auth flows would each need allow-listing, so it's
  // deferred rather than risked at launch.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
