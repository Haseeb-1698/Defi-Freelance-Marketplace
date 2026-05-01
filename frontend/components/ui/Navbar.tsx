"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useAccountEffect } from "wagmi";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { signOut } from "@/lib/siwe";

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      className={`text-sm font-medium transition-colors duration-200 ${
        active
          ? "text-amber-400"
          : "text-[#94a3b8] hover:text-[#e2e8f0]"
      }`}
    >
      {children}
    </Link>
  );
}

export function Navbar() {
  const { address } = useAccount();
  const [role, setRole] = useState<string | null>(null);
  const router = useRouter();
  const prevAddress = useRef<string | undefined>(undefined);

  useAccountEffect({
    onConnect({ address: newAddress }) {
      if (prevAddress.current && prevAddress.current !== newAddress) {
        // Wallet switched to a different account — invalidate old session
        signOut();
        setRole(null);
        router.push("/auth");
      }
      prevAddress.current = newAddress;
    },
    onDisconnect() {
      signOut();
      setRole(null);
      prevAddress.current = undefined;
      router.push("/auth");
    },
  });

  useEffect(() => {
    if (!address) { setRole(null); return; }
    api.get("/users/me").then((u) => setRole(u?.role)).catch(() => setRole(null));
  }, [address]);

  return (
    <header className="sticky top-0 z-50 border-b border-[#1c2333] bg-[#080b12]/90 backdrop-blur-md">
      <nav className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-6">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <span className="text-amber-400 text-lg">⬡</span>
          <span className="font-display font-semibold text-[#e2e8f0] tracking-tight">
            FreelanceChain
          </span>
        </Link>

        {/* Nav links */}
        <div className="flex items-center gap-5">
          <NavLink href="/jobs">Browse Jobs</NavLink>
          {role === "CLIENT" && <NavLink href="/jobs/new">Post Job</NavLink>}
          {address && (
            <NavLink href={role === "CLIENT" ? "/dashboard/client" : "/dashboard/freelancer"}>
              Dashboard
            </NavLink>
          )}
          {address && <NavLink href="/messages">Messages</NavLink>}
          {address && <NavLink href="/settings">Settings</NavLink>}
          {role === "ADMIN" && (
            <Link href="/admin" className="text-sm font-medium text-rose-400 hover:text-rose-300 transition-colors">
              Admin
            </Link>
          )}
        </div>

        {/* Wallet connect */}
        <div className="shrink-0">
          <ConnectButton showBalance={false} chainStatus="icon" accountStatus="avatar" />
        </div>
      </nav>
    </header>
  );
}
