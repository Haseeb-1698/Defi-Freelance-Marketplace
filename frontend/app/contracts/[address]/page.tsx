"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { parseUnits, keccak256, toBytes } from "viem";
import { api } from "@/lib/api";
import { MILESTONE_ESCROW_ABI, ERC20_ABI } from "@/lib/abis";
import { assertWalletSession, signOut } from "@/lib/siwe";

// Maps DB enum strings → display names (and vice versa)
const STATUS_DISPLAY: Record<string, string> = {
  PENDING:   "Pending",
  SUBMITTED: "Submitted",
  APPROVED:  "Approved",
  PAID:      "Paid",
  DISPUTED:  "Disputed",
  RESOLVED:  "Resolved",
};

function milestoneBadge(status: string) {
  const map: Record<string, string> = {
    PENDING:   "badge badge-gray",
    SUBMITTED: "badge badge-cyan",
    APPROVED:  "badge badge-emerald",
    PAID:      "badge badge-emerald",
    DISPUTED:  "badge badge-rose",
    RESOLVED:  "badge badge-purple",
  };
  return map[status] ?? "badge badge-gray";
}

function contractBadge(status: string) {
  const map: Record<string, string> = {
    CREATED:     "badge badge-amber",
    FUNDED:      "badge badge-cyan",
    IN_PROGRESS: "badge badge-cyan",
    COMPLETED:   "badge badge-emerald",
    DISPUTED:    "badge badge-rose",
    CANCELLED:   "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

export default function ContractPage() {
  const { address: escrowAddress } = useParams<{ address: string }>();
  const { address: wallet } = useAccount();
  const publicClient = usePublicClient();
  const router = useRouter();
  const [contract, setContract] = useState<any>(null);
  const [usdcAddress, setUsdcAddress] = useState<string>("");
  const [arbitratorAddress, setArbitratorAddress] = useState<string>(""); // read from contract, not env
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [txLoading, setTxLoading] = useState<string | null>(null);
  const [txError, setTxError] = useState<string>("");
  const [conversations, setConversations] = useState<any[]>([]);

  const { writeContractAsync } = useWriteContract();

  // Re-sync from chain then refresh local state — call after every tx
  async function refreshContract() {
    try {
      await api.post(`/chain/sync/${escrowAddress}`, {});
    } catch {
      // sync failed (e.g. chain unreachable) — still fetch latest DB state
    }
    try {
      const updated = await api.get(`/contracts/${escrowAddress}`);
      setContract(updated);
    } catch {
      // ignore read errors, keep current state
    }
  }

  useEffect(() => {
    setMe(null);
    setConversations([]);
    setLoading(true);
    Promise.all([
      api.get(`/contracts/${escrowAddress}`),
      wallet ? api.get("/users/me").catch(() => null) : Promise.resolve(null),
      wallet
        ? api
            .get("/messaging/conversations")
            .then((c: any[]) => setConversations(c))
            .catch(() => null)
        : Promise.resolve(null),
      api.getChainConfig().then((cfg) => {
        if (cfg.mockUSDC) setUsdcAddress(cfg.mockUSDC);
      }).catch(() => null),
    ]).then(([c, u]) => {
      if (u && !assertWalletSession(u, wallet)) {
        signOut();
        router.replace("/auth");
        return;
      }
      setContract(c);
      setMe(u);
      // Read the arbitrator address directly from the on-chain contract
      if (c && publicClient) {
        publicClient.readContract({
          address: escrowAddress as `0x${string}`,
          abi: MILESTONE_ESCROW_ABI,
          functionName: "arbitrator",
        }).then((addr) => setArbitratorAddress((addr as string).toLowerCase()))
          .catch(() => {});
      }
      // Background sync to catch any events the watcher may have missed
      if (c && ["CREATED", "FUNDED", "IN_PROGRESS"].includes(c.status)) {
        api.post(`/chain/sync/${escrowAddress}`, {})
          .then(() => api.get(`/contracts/${escrowAddress}`))
          .then(setContract)
          .catch(() => {});
      }
    }).finally(() => setLoading(false));
  }, [escrowAddress, wallet, router]);

  // Auto-poll every 5 s so both parties see each other's actions without manual refresh
  useEffect(() => {
    if (!contract) return;
    if (!["FUNDED", "IN_PROGRESS"].includes(contract.status)) return;
    const interval = setInterval(() => {
      api.get(`/contracts/${escrowAddress}`).then(setContract).catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [contract?.status, escrowAddress]);

  async function fund() {
    if (!usdcAddress || !publicClient) {
      setTxError("USDC token address not loaded. Is the backend running?");
      return;
    }
    setTxLoading("fund");
    setTxError("");
    try {
      const total = contract.milestones.reduce(
        (s: number, m: any) => s + Number(m.amount),
        0,
      );
      const totalUnits = parseUnits(total.toString(), 6);

      // 1. Approve USDC spend
      const approveHash = await writeContractAsync({
        address: usdcAddress as `0x${string}`,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [escrowAddress as `0x${string}`, totalUnits],
      });
      await publicClient.waitForTransactionReceipt({ hash: approveHash });

      // 2. Fund escrow
      const fundHash = await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "fund",
      });
      await publicClient.waitForTransactionReceipt({ hash: fundHash });

      await refreshContract();
    } catch (e: any) {
      setTxError(e.shortMessage ?? e.message ?? "Transaction failed");
    } finally {
      setTxLoading(null);
    }
  }

  async function submitDeliverable(index: number, uri: string) {
    if (!publicClient) {
      setTxError("Network client not ready. Refresh and try again.");
      return;
    }
    setTxLoading(`submit-${index}`);
    setTxError("");
    try {
      const hash = keccak256(toBytes(uri));
      const submitHash = await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "submitDeliverable",
        args: [BigInt(index), uri, hash],
      });
      await publicClient.waitForTransactionReceipt({ hash: submitHash });
      await refreshContract();
    } catch (e: any) {
      setTxError(e.shortMessage ?? e.message ?? "Transaction failed");
    } finally {
      setTxLoading(null);
    }
  }

  async function approveMilestone(index: number) {
    if (!publicClient) {
      setTxError("Network client not ready. Refresh and try again.");
      return;
    }
    setTxLoading(`approve-${index}`);
    setTxError("");
    try {
      const approveHash = await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "approveMilestone",
        args: [BigInt(index)],
      });
      await publicClient.waitForTransactionReceipt({ hash: approveHash });
      await refreshContract();
    } catch (e: any) {
      setTxError(e.shortMessage ?? e.message ?? "Transaction failed");
    } finally {
      setTxLoading(null);
    }
  }

  async function openDispute(index: number, reasonURI: string) {
    setTxLoading(`dispute-${index}`);
    setTxError("");
    try {
      const disputeHash = await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "openDispute",
        args: [BigInt(index), reasonURI],
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: disputeHash });
      await refreshContract();
    } catch (e: any) {
      setTxError(e.shortMessage ?? e.message ?? "Transaction failed");
    } finally {
      setTxLoading(null);
    }
  }

  async function resolveDispute(index: number, awardToFreelancer: boolean) {
    if (!publicClient) {
      setTxError("Network client not ready. Refresh and try again.");
      return;
    }
    setTxLoading(`resolve-${index}`);
    setTxError("");
    try {
      const resolveHash = await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "resolveDispute",
        args: [BigInt(index), awardToFreelancer],
      });
      await publicClient.waitForTransactionReceipt({ hash: resolveHash });
      await refreshContract();
    } catch (e: any) {
      setTxError(e.shortMessage ?? e.message ?? "Transaction failed");
    } finally {
      setTxLoading(null);
    }
  }

  async function consentCancel() {
    setTxLoading("cancel");
    setTxError("");
    try {
      const cancelHash = await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "consentCancel",
      });
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: cancelHash });
      await refreshContract();
    } catch (e: any) {
      setTxError(e.shortMessage ?? e.message ?? "Transaction failed");
    } finally {
      setTxLoading(null);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-4">
        <div className="skeleton h-6 w-1/3" />
        <div className="skeleton h-4 w-1/2" />
        <div className="skeleton h-32 w-full" />
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center">
        <p className="text-4xl mb-4">⛓️</p>
        <p className="text-[#94a3b8]">Contract not found.</p>
      </div>
    );
  }

  const clientWallet = contract.bid?.job?.client?.walletAddress?.toLowerCase();
  const freelancerWallet = contract.bid?.freelancer?.walletAddress?.toLowerCase();
  const isClient = wallet?.toLowerCase() === clientWallet;
  const isFreelancer = wallet?.toLowerCase() === freelancerWallet;
  const isArbitrator = !!arbitratorAddress && wallet?.toLowerCase() === arbitratorAddress;

  const totalAmount = contract.milestones.reduce(
    (s: number, m: any) => s + Number(m.amount),
    0,
  );
  const paidAmount = contract.milestones
    .filter((m: any) => m.status === "PAID" || m.status === "APPROVED")
    .reduce((s: number, m: any) => s + Number(m.amount), 0);

  const convId = contract.bid?.job?.id
    ? conversations.find((c) => c.jobId === contract.bid.job.id)?.id
    : null;

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4 mb-2">
          <h1 className="font-display text-2xl font-bold text-[#e2e8f0]">Escrow Contract</h1>
          <span className={contractBadge(contract.status)}>{contract.status}</span>
        </div>
        <p className="font-mono text-xs text-[#475569] mb-4 break-all">{escrowAddress}</p>

        {/* Parties */}
        <div className="flex gap-4 text-xs text-[#475569] mb-4">
          {clientWallet && (
            <span>
              Client:{" "}
              <span className="text-[#94a3b8] font-mono">
                {contract.bid.job.client.displayName ?? clientWallet.slice(0, 12) + "…"}
              </span>
            </span>
          )}
          {freelancerWallet && (
            <span>
              Freelancer:{" "}
              <span className="text-[#94a3b8] font-mono">
                {contract.bid.freelancer.displayName ?? freelancerWallet.slice(0, 12) + "…"}
              </span>
            </span>
          )}
          {arbitratorAddress && (
            <span>
              Arbitrator:{" "}
              <span className={`font-mono ${isArbitrator ? "text-amber-400" : "text-[#94a3b8]"}`}>
                {arbitratorAddress.slice(0, 10)}…{isArbitrator ? " (you)" : ""}
              </span>
            </span>
          )}
        </div>

        <div className="card p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-[#94a3b8]">Escrow Progress</span>
            <span className="text-[#e2e8f0] font-mono">
              ${paidAmount.toFixed(0)} / ${totalAmount.toFixed(0)}
            </span>
          </div>
          <div className="h-2 bg-[#1c2333] rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all duration-700"
              style={{ width: totalAmount > 0 ? `${(paidAmount / totalAmount) * 100}%` : "0%" }}
            />
          </div>
        </div>
      </div>

      {/* Error banner */}
      {txError && (
        <div className="mb-4 bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3">
          <p className="text-rose-400 text-sm">{txError}</p>
        </div>
      )}

      {/* Messages Row */}
      <div className="flex gap-3 mb-6">
        <button
          onClick={() => router.push("/messages")}
          className="btn-outline flex items-center gap-2"
        >
          💬 {convId ? "Message" : "Open Messages"}
        </button>
        <div className="flex-1" />
        {isClient && (contract.status === "FUNDED" || contract.status === "IN_PROGRESS") && (
          <button
            onClick={consentCancel}
            disabled={txLoading === "cancel"}
            className="btn-ghost text-xs text-rose-400 hover:text-rose-300"
          >
            {txLoading === "cancel" ? "Cancelling…" : "Request Cancel"}
          </button>
        )}
      </div>

      {/* Fund escrow button */}
      {isClient && contract.status === "CREATED" && (
        <div className="mb-6 card p-5 border border-amber-500/20">
          <h3 className="font-medium text-amber-400 mb-2">Fund the Escrow</h3>
          <p className="text-xs text-[#94a3b8] mb-4">
            Approves ${totalAmount.toFixed(2)} USDC to the escrow. Funds are held on-chain and
            released only when you approve each milestone.
          </p>
          <button
            onClick={fund}
            disabled={txLoading === "fund"}
            className="btn-primary w-full py-3"
          >
            {txLoading === "fund" ? (
              <span className="flex items-center gap-2 justify-center">
                <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                Approving & Funding…
              </span>
            ) : (
              `Fund Escrow — $${totalAmount.toFixed(2)} USDC`
            )}
          </button>
        </div>
      )}

      {/* Milestones */}
      <h2 className="section-title mb-4">
        Milestones{" "}
        <span className="text-[#475569] font-mono text-sm font-normal">
          ({contract.milestones.length})
        </span>
      </h2>

      <div className="space-y-4">
        {contract.milestones.map((m: any) => {
          const statusStr: string = m.status ?? "PENDING";
          const displayName = STATUS_DISPLAY[statusStr] ?? statusStr;

          return (
            <div key={m.id} className="card p-5">
              <div className="flex justify-between items-start gap-4 mb-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#475569] bg-[#141926] border border-[#1c2333] px-2 py-0.5 rounded">
                    #{m.index + 1}
                  </span>
                  <h3 className="font-medium text-[#e2e8f0]">{m.description}</h3>
                </div>
                <span className={milestoneBadge(statusStr)}>{displayName}</span>
              </div>

              <div className="flex items-center gap-4 mb-3 text-sm">
                <span className="font-display font-bold text-amber-400">
                  ${Number(m.amount).toFixed(2)}
                </span>
                <span className="text-[#475569]">
                  Due: {new Date(m.dueDate).toLocaleDateString()}
                </span>
              </div>

              {m.deliverableCid && (
                <a
                  href={`https://w3s.link/ipfs/${m.deliverableCid}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 transition-colors mb-3"
                >
                  <span>📎</span> View Deliverable on IPFS
                </a>
              )}

              {/* Freelancer: submit deliverable */}
              {isFreelancer &&
                statusStr === "PENDING" &&
                (contract.status === "FUNDED" || contract.status === "IN_PROGRESS") && (
                  <FileSubmitForm
                    milestoneIndex={m.index}
                    onSubmit={(uri) => submitDeliverable(m.index, uri)}
                    loading={txLoading === `submit-${m.index}`}
                  />
                )}

              {/* Client: approve or dispute */}
              {isClient && statusStr === "SUBMITTED" && (
                <div className="mt-4 p-4 bg-[#141926] border border-[#1c2333] rounded-lg">
                  <p className="text-sm text-[#94a3b8] mb-3">
                    Freelancer submitted their work. Approve to release payment or open a dispute.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => approveMilestone(m.index)}
                      disabled={!!txLoading}
                      className="btn-success disabled:opacity-50"
                    >
                      {txLoading === `approve-${m.index}` ? "Approving…" : "Approve & Release Payment"}
                    </button>
                    <DisputeButton
                      onDispute={(reason) => openDispute(m.index, reason)}
                      disabled={!!txLoading}
                      loading={txLoading === `dispute-${m.index}`}
                    />
                  </div>
                </div>
              )}

              {/* Disputed state */}
              {statusStr === "DISPUTED" && (
                <div className="mt-3 space-y-3">
                  <div className="px-3 py-2 bg-rose-500/10 border border-rose-500/20 rounded text-xs text-rose-400">
                    Dispute open — awaiting arbitrator resolution
                  </div>
                  {isArbitrator && (
                    <div className="p-4 bg-[#141926] border border-amber-500/30 rounded-lg">
                      <p className="text-sm font-medium text-amber-400 mb-1">Arbitrator Panel</p>
                      <p className="text-xs text-[#94a3b8] mb-3">
                        Review the submitted deliverable and decide who receives the ${Number(m.amount).toFixed(2)}.
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => resolveDispute(m.index, true)}
                          disabled={!!txLoading}
                          className="btn-success flex-1 disabled:opacity-50 text-sm"
                        >
                          {txLoading === `resolve-${m.index}` ? "Resolving…" : "Award to Freelancer"}
                        </button>
                        <button
                          onClick={() => resolveDispute(m.index, false)}
                          disabled={!!txLoading}
                          className="btn-danger flex-1 disabled:opacity-50 text-sm"
                        >
                          {txLoading === `resolve-${m.index}` ? "Resolving…" : "Refund to Client"}
                        </button>
                      </div>
                    </div>
                  )}
                  {!isArbitrator && (isClient || isFreelancer) && (
                    <p className="text-xs text-[#475569]">
                      The arbitrator wallet must connect to resolve this dispute.
                    </p>
                  )}
                </div>
              )}
              {statusStr === "RESOLVED" && (
                <div className="mt-3 px-3 py-2 bg-purple-500/10 border border-purple-500/20 rounded text-xs text-purple-400">
                  Dispute resolved by arbitrator
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

function FileSubmitForm({
  milestoneIndex,
  onSubmit,
  loading,
}: {
  milestoneIndex: number;
  onSubmit: (uri: string) => void;
  loading: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [manualCid, setManualCid] = useState("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadProgress(`Uploading ${file.name}…`);
    try {
      const cid = await api.uploadFile(file);
      setUploadProgress(`Uploaded! CID: ${cid.slice(0, 20)}…`);
      setTimeout(() => {
        onSubmit(cid);
        setUploading(false);
        setUploadProgress("");
      }, 800);
    } catch (err: any) {
      setUploadProgress(`Upload failed: ${err.message}`);
      setUploading(false);
    }
  }

  return (
    <div className="mt-3 space-y-3">
      <div className="flex gap-2">
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileChange}
          disabled={uploading}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading || loading}
          className="btn-outline text-sm px-4 py-2"
        >
          {uploading ? "Uploading…" : "Upload File"}
        </button>
        <input
          value={manualCid}
          onChange={(e) => setManualCid(e.target.value)}
          placeholder="Or enter IPFS CID…"
          className="input-sm flex-1"
        />
        <button
          onClick={() => { if (manualCid) onSubmit(manualCid); }}
          disabled={!manualCid || loading}
          className="btn-primary text-sm px-4 py-2 disabled:opacity-40"
        >
          {loading ? "Submitting…" : "Submit"}
        </button>
      </div>
      {uploadProgress && (
        <p className="text-xs text-[#94a3b8]">{uploadProgress}</p>
      )}
    </div>
  );
}

function DisputeButton({
  onDispute,
  disabled,
  loading,
}: {
  onDispute: (reason: string) => void;
  disabled: boolean;
  loading: boolean;
}) {
  const [showInput, setShowInput] = useState(false);
  const [reason, setReason] = useState("");

  if (!showInput) {
    return (
      <button
        onClick={() => setShowInput(true)}
        disabled={disabled}
        className="btn-danger disabled:opacity-50"
      >
        Open Dispute
      </button>
    );
  }

  return (
    <div className="flex gap-2 flex-1">
      <input
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (optional)…"
        className="input-sm flex-1"
      />
      <button
        onClick={() => { onDispute(reason); setShowInput(false); }}
        disabled={loading}
        className="btn-danger disabled:opacity-50"
      >
        {loading ? "Opening…" : "Confirm"}
      </button>
      <button
        onClick={() => setShowInput(false)}
        className="btn-ghost text-sm"
      >
        Cancel
      </button>
    </div>
  );
}
