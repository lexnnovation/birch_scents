import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/** The origin of a public URL from the environment, or nothing if it isn't set. */
function originOf(url: string | undefined): string {
  try {
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
}

// Where the browser may load from. Scripts stay limited to this site, Paystack
// and Apple Pay (offered inside Paystack's window), so a script injected from
// anywhere else won't run. Data goes only to our API, Supabase and Paystack.
const paystack = "https://*.paystack.co https://*.paystack.com";
const supabase = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${paystack} https://applepay.cdn-apple.com`,
  `style-src 'self' 'unsafe-inline' ${paystack}`,
  "img-src 'self' blob: data: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${originOf(process.env.NEXT_PUBLIC_API_URL)} ${supabase} ${supabase.replace(/^https:/, "wss:")} ${paystack}`,
  `frame-src ${paystack} ${supabase}`,
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
]
  .join("; ")
  .replace(/ {2,}/g, " ");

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
  // Security headers, including the Content-Security-Policy above.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
        ],
      },
    ];
  },
};

export default nextConfig;
