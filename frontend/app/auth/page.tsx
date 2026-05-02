"use client";

import { useAccount, useSignMessage, useChainId } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "@/lib/siwe";

export default function AuthPage() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { signMessageAsync } = useSignMessage();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  async function handleSignIn() {
    if (!address) return;
    setLoading(true);
    setError("");
    try {
      await signIn(address, chainId, (msg) => signMessageAsync({ message: msg }));
      router.push("/settings");
    } catch (e: any) {
      setError(e.message ?? "Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[88vh] flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="card p-8 text-center">
          {/* Icon */}
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-amber-500/10 border border-amber-500/20
                          flex items-center justify-center text-2xl">
            🔑
          </div>

          <h1 className="font-display text-3xl font-bold text-[#e2e8f0] mb-2">
            Sign in with Ethereum
          </h1>
          <p className="text-[#94a3b8] mb-8 text-sm leading-relaxed">
            Connect your MetaMask wallet and sign a message to authenticate.
            No email or password required.
          </p>

          {!mounted ? (
            <div className="flex justify-center">
              <div className="h-10 w-40 rounded-lg border border-[#1c2333] bg-[#141926]" />
            </div>
          ) : !isConnected ? (
            <div className="flex justify-center">
              <ConnectButton />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Connected wallet */}
              <div className="bg-[#141926] border border-[#1c2333] rounded-lg px-4 py-3 text-center">
                <p className="text-xs text-[#475569] mb-1">Connected wallet</p>
                <p className="font-mono text-sm text-[#94a3b8] truncate">{address}</p>
              </div>

              <button
                onClick={handleSignIn}
                disabled={loading}
                className="btn-primary w-full py-3 text-base"
              >
                {loading ? (
                  <span className="flex items-center gap-2 justify-center">
                    <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    Signing…
                  </span>
                ) : (
                  "Sign in with Ethereum"
                )}
              </button>
            </div>
          )}

          {error && (
            <div className="mt-4 bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3">
              <p className="text-rose-400 text-sm">{error}</p>
            </div>
          )}
        </div>

        <p className="text-center text-[#475569] text-xs mt-6">
          By signing in you agree to the{" "}
          <span className="text-[#94a3b8]">EIP-4361 SIWE standard</span>.
          Your signature never leaves your device.
        </p>
      </div>
    </div>
  );
}
