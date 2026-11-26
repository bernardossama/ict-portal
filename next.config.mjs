// Live input() needs the page to be "cross-origin isolated" (SharedArrayBuffer).
// Only the pages where students run code get these headers.
// If something on those pages ever breaks, set LIVE_INPUT=off in Vercel to turn this off;
// input() then falls back to a "type your inputs first" box.
const live = process.env.LIVE_INPUT !== "off";

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    if (!live) return [];
    return [
      {
        source: "/student/assessments/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};
export default nextConfig;
