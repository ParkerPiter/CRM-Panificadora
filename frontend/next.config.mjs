/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  experimental: {
    // El comprobante (hasta 5 MB) viaja por una Server Action, que por defecto admite 1 MB.
    serverActions: { bodySizeLimit: "6mb" },
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/auth/v1/login",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
