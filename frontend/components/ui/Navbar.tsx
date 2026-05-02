"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { useEffect, useState } from "react";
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
  const [mounted, setMounted] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [roleLoading, setRoleLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!address) { setRole(null); setRoleLoading(false); return; }
    setRoleLoading(true);
    api.get("/users/me")
      .then((u) => {
        if (u?.walletAddress?.toLowerCase() !== address.toLowerCase()) {
          signOut();
          setRole(null);
          setRoleLoading(false);
          router.push("/auth");
          return;
        }
        setRole(u?.role);
        setRoleLoading(false);
      })
      .catch(() => {
        setRole(null);
        setRoleLoading(false);
      });
  }, [address, mounted, router]);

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
          {mounted && (
            <>
              {role === "CLIENT" && <NavLink href="/jobs/new">Post Job</NavLink>}
              {address && !roleLoading && (
                <>
                  <NavLink href="/dashboard/client">Client</NavLink>
                  <NavLink href="/dashboard/freelancer">Freelancer</NavLink>
                </>
              )}
              {address && <NavLink href="/messages">Messages</NavLink>}
              {address && <NavLink href="/settings">Settings</NavLink>}
              {role === "ADMIN" && (
                <Link href="/admin" className="text-sm font-medium text-rose-400 hover:text-rose-300 transition-colors">
                  Admin
                </Link>
              )}
            </>
          )}
        </div>

        {/* Wallet connect */}
        <div className="shrink-0">
          {mounted ? (
            <ConnectButton showBalance={false} chainStatus="icon" accountStatus="avatar" />
          ) : (
            <div className="h-9 w-24 rounded-lg border border-[#1c2333] bg-[#141926]" />
          )}
        </div>
      </nav>
    </header>
  );
}
