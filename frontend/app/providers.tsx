"use client";

import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import "@rainbow-me/rainbowkit/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, useAccount } from "wagmi";
import { wagmiConfig } from "@/lib/wagmi";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/siwe";

function AccountSessionGuard({ queryClient }: { queryClient: QueryClient }) {
  const { address, isConnected } = useAccount();
  const router = useRouter();
  const pathname = usePathname();
  const prevAddress = useRef<string | null>(null);

  useEffect(() => {
    if (!isConnected || !address) {
      prevAddress.current = null;
      signOut();
      queryClient.clear();
      if (pathname !== "/auth") router.replace("/auth");
      return;
    }

    const currentAddress = address.toLowerCase();
    const signedInWallet = localStorage.getItem("auth_wallet")?.toLowerCase() ?? null;

    if (prevAddress.current && prevAddress.current !== currentAddress) {
      signOut();
      queryClient.clear();
      router.replace("/auth");
      prevAddress.current = currentAddress;
      return;
    }

    if (signedInWallet && signedInWallet !== currentAddress) {
      signOut();
      queryClient.clear();
      router.replace("/auth");
      prevAddress.current = currentAddress;
      return;
    }

    prevAddress.current = currentAddress;
  }, [address, isConnected, pathname, queryClient, router]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <AccountSessionGuard queryClient={queryClient} />
        <RainbowKitProvider theme={darkTheme()}>
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
