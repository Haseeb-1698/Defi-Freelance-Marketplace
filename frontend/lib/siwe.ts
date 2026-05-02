import { api } from "./api";
import { clearApiCache } from "./api";

function buildSiweMessage(domain: string, address: string, uri: string, chainId: number, nonce: string): string {
  const issuedAt = new Date().toISOString();
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    address,
    "",
    "Sign in to Decentralized Freelance Marketplace",
    "",
    `URI: ${uri}`,
    "Version: 1",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join("\n");
}

export async function signIn(address: string, chainId: number, signMessage: (msg: string) => Promise<string>) {
  signOut();

  const { nonce } = await api.get(`/auth/nonce?address=${address}`);

  const message = buildSiweMessage(
    window.location.host,
    address,
    window.location.origin,
    chainId,
    nonce,
  );

  const signature = await signMessage(message);

  const { accessToken } = await api.post("/auth/verify", { message, signature });
  localStorage.setItem("access_token", accessToken);
  localStorage.setItem("auth_wallet", address.toLowerCase());
  return accessToken;
}

export function signOut() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("auth_wallet");
  clearApiCache();
}

export function isSignedInAs(address?: string | null) {
  if (typeof window === "undefined" || !address) return false;

  return localStorage.getItem("auth_wallet")?.toLowerCase() === address.toLowerCase()
    && !!localStorage.getItem("access_token");
}

export function assertWalletSession(user: any, address?: string | null) {
  if (!address || !user?.walletAddress) return false;
  return user.walletAddress.toLowerCase() === address.toLowerCase();
}
