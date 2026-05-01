import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { sepolia, localhost, mainnet } from "wagmi/chains";
import { createConfig, http } from "wagmi";

const chainId = parseInt(process.env.NEXT_PUBLIC_CHAIN_ID || "31337");

const chain = chainId === 31337 ? localhost : chainId === 11155111 ? sepolia : mainnet;

export const wagmiConfig = getDefaultConfig({
  appName: "Decentralized Freelance Marketplace",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "demo",
  chains: [chain],
  ssr: true,
});

export const publicClient = createConfig({
  chains: [chain],
  transports: {
    [chain.id]: http(),
  },
});
