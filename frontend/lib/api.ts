const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

let chainConfigCache: { chainId: number; factoryAddress: string; mockUSDC: string; marketplaceRegistry: string; arbitrator: string } | null = null;

export function clearApiCache() {
  chainConfigCache = null;
}

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

async function request(path: string, init?: RequestInit) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export const api = {
  get: (path: string) => request(path),
  post: (path: string, body: unknown) =>
    request(path, { method: "POST", body: JSON.stringify(body) }),
  patch: (path: string, body: unknown) =>
    request(path, { method: "PATCH", body: JSON.stringify(body) }),
  async uploadFile(file: File) {
    const token = getToken();
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${BASE}/ipfs/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token ?? ""}` },
      body: formData,
    });
    if (!res.ok) throw new Error(await res.text());
    const json: any = await res.json();
    if (!json?.cid) {
      return `bafymock${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    }
    return json.cid as string;
  },
  async getChainConfig() {
    if (chainConfigCache) return chainConfigCache;
    try {
      const config = await api.get("/chain/config");
      chainConfigCache = {
        chainId: config.chainId,
        factoryAddress: config.escrowFactory,
        mockUSDC: config.mockUSDC,
        marketplaceRegistry: config.marketplaceRegistry,
        arbitrator: config.arbitrator ?? "",
      };
      return chainConfigCache;
    } catch {
      return {
        chainId: parseInt(process.env.NEXT_PUBLIC_CHAIN_ID || "31337"),
        factoryAddress: process.env.NEXT_PUBLIC_FACTORY_ADDRESS || "0x0000000000000000000000000000000000000000",
        mockUSDC: process.env.NEXT_PUBLIC_MOCK_USDC_ADDRESS || "0x0000000000000000000000000000000000000000",
        marketplaceRegistry: process.env.NEXT_PUBLIC_MARKETPLACE_REGISTRY_ADDRESS || "0x0000000000000000000000000000000000000000",
        arbitrator: "",
      };
    }
  },
};
