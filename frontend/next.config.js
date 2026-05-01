/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  images: {
    domains: ["w3s.link", "ipfs.io"],
  },
};

module.exports = nextConfig;
