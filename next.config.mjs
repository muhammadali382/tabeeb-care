/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { useTypeScriptCli: false },
  serverExternalPackages: ["pg", "@electric-sql/pglite", "tesseract.js"],
  outputFileTracingIncludes: {
    "/api/ocr": [
      "./public/tessdata/**/*",
      "./public/demo-lab-report.png",
      "./public/demo-prescription.png",
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), geolocation=(), microphone=(self)",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
