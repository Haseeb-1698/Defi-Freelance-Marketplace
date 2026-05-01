"use client";

import { useEffect, useState } from "react";
import { useWriteContract } from "wagmi";
import { api } from "@/lib/api";
import { MILESTONE_ESCROW_ABI } from "@/lib/abis";

type Tab = "disputes" | "users" | "jobs";

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("disputes");
  const [users, setUsers] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [txLoading, setTxLoading] = useState<string | null>(null);
  const { writeContractAsync } = useWriteContract();

  useEffect(() => {
    if (tab === "users") api.get("/admin/users").then(setUsers);
    if (tab === "jobs") api.get("/admin/jobs").then(setJobs);
    if (tab === "disputes") api.get("/admin/disputes").then(setDisputes);
  }, [tab]);

  async function resolveDispute(dispute: any, awardToFreelancer: boolean) {
    setTxLoading(dispute.id);
    try {
      await writeContractAsync({
        address: dispute.contract.escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "resolveDispute",
        args: [BigInt(dispute.milestone?.index ?? 0), awardToFreelancer],
      });
      await api.patch(`/admin/disputes/${dispute.id}/resolve`, {
        resolution: awardToFreelancer ? "FREELANCER" : "CLIENT",
      });
      setDisputes((prev) => prev.filter((d) => d.id !== dispute.id));
    } finally {
      setTxLoading(null);
    }
  }

  async function banUser(id: string, banned: boolean) {
    await api.patch(`/admin/users/${id}/ban`, { banned });
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, banned } : u)));
  }

  const tabs: Tab[] = ["disputes", "users", "jobs"];

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20
                        flex items-center justify-center text-rose-400 text-sm">
          ⚠
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#e2e8f0]">Admin Panel</h1>
          <p className="text-[#475569] text-xs">Restricted — admin access only</p>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-8 bg-[#0e1219] border border-[#1c2333] rounded-xl p-1 w-fit">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-medium capitalize transition-all duration-200 ${
              tab === t
                ? "bg-[#141926] text-[#e2e8f0] shadow-sm"
                : "text-[#475569] hover:text-[#94a3b8]"
            }`}
          >
            {t}
            {t === "disputes" && disputes.length > 0 && (
              <span className="ml-2 badge badge-rose px-1.5 py-0 text-xs">{disputes.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Disputes ── */}
      {tab === "disputes" && (
        <div className="space-y-4">
          {disputes.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="text-3xl mb-3">⚖️</p>
              <p className="text-[#475569]">No open disputes. Everything is clean.</p>
            </div>
          ) : (
            disputes.map((d) => (
              <div key={d.id} className="card p-5">
                <div className="mb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="badge badge-rose">Dispute</span>
                    <span className="font-mono text-xs text-[#475569] truncate">
                      {d.contract?.escrowAddress}
                    </span>
                  </div>
                  <p className="text-sm text-[#94a3b8]">
                    Opened by:{" "}
                    <span className="text-[#e2e8f0]">
                      {d.openedBy?.displayName ?? d.openedBy?.walletAddress?.slice(0, 12) + "…"}
                    </span>
                  </p>
                  {d.reasonCid && (
                    <a
                      href={`https://w3s.link/ipfs/${d.reasonCid}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors mt-1 inline-block"
                    >
                      📎 View Reason on IPFS
                    </a>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => resolveDispute(d, true)}
                    disabled={txLoading === d.id}
                    className="btn-success"
                  >
                    {txLoading === d.id ? "Processing…" : "Award Freelancer"}
                  </button>
                  <button
                    onClick={() => resolveDispute(d, false)}
                    disabled={txLoading === d.id}
                    className="btn-danger"
                  >
                    Refund Client
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Users ── */}
      {tab === "users" && (
        <div className="space-y-3">
          {users.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="text-[#475569]">No users found.</p>
            </div>
          ) : (
            users.map((u) => (
              <div key={u.id} className="card card-hover flex items-center gap-4 p-4">
                <div className="w-9 h-9 rounded-full bg-[#141926] border border-[#1c2333]
                                flex items-center justify-center font-display font-bold text-[#94a3b8] shrink-0">
                  {(u.displayName ?? u.walletAddress)[0].toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-medium text-[#e2e8f0] truncate">
                      {u.displayName ?? "Anonymous"}
                    </p>
                    {u.banned && <span className="badge badge-rose text-xs">BANNED</span>}
                  </div>
                  <p className="font-mono text-xs text-[#475569] truncate">{u.walletAddress}</p>
                  <p className="text-xs text-[#475569] mt-0.5">{u.role}</p>
                </div>

                <button
                  onClick={() => banUser(u.id, !u.banned)}
                  className={u.banned ? "btn-success text-sm px-3 py-1.5" : "btn-danger text-sm px-3 py-1.5"}
                >
                  {u.banned ? "Unban" : "Ban"}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Jobs ── */}
      {tab === "jobs" && (
        <div className="space-y-3">
          {jobs.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="text-[#475569]">No jobs found.</p>
            </div>
          ) : (
            jobs.map((j) => (
              <div key={j.id} className="card flex items-center gap-4 p-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-[#e2e8f0] truncate">{j.title}</p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    <span className="text-amber-400 font-mono">${Number(j.budget).toFixed(0)}</span>
                    {" · "}
                    {j.status}
                    {" · "}
                    {j.category}
                  </p>
                </div>
                <a
                  href={`/jobs/${j.id}`}
                  className="btn-ghost text-sm px-3 py-1.5 shrink-0"
                >
                  View
                </a>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
