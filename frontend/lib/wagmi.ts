"use client";

import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { sepolia, localhost, mainnet } from "wagmi/chains";
import { defineChain } from "viem";

const chainId = parseInt(process.env.NEXT_PUBLIC_CHAIN_ID || "31337");
const localRpcUrl = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";

const chain =
  chainId === 31337
    ? defineChain({
        ...localhost,
        rpcUrls: { default: { http: [localRpcUrl] } },
      })
    : chainId === 1337
      ? defineChain({
          id: 1337,
          name: "Ganache",
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: { default: { http: [localRpcUrl] } },
        })
      : chainId === 11155111
        ? sepolia
        : mainnet;

export const wagmiConfig = getDefaultConfig({
  appName: "Decentralized Freelance Marketplace",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "demo",
  chains: [chain],
  ssr: false,
});
