/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  images: {
    domains: ["w3s.link", "ipfs.io"],
  },
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      "@react-native-async-storage/async-storage": false,
      "pino-pretty": false,
    };
    if (isServer) {
      config.resolve.alias["idb-keyval"] = false;
    }
    return config;
  },
};

module.exports = nextConfig;
