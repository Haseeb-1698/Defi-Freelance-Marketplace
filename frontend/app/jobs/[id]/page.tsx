"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount, useWriteContract, usePublicClient, useChainId } from "wagmi";
import { parseUnits, decodeEventLog } from "viem";
import { api } from "@/lib/api";
import { ESCROW_FACTORY_ABI, MARKETPLACE_REGISTRY_ABI } from "@/lib/abis";
import { assertWalletSession, signOut } from "@/lib/siwe";

function statusBadge(status: string) {
  const map: Record<string, string> = {
    OPEN:       "badge badge-amber",
    HIRED:      "badge badge-cyan",
    IN_PROGRESS:"badge badge-cyan",
    COMPLETED:  "badge badge-emerald",
    CANCELLED:  "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

function bidStatusBadge(status: string) {
  const map: Record<string, string> = {
    PENDING:  "badge badge-amber",
    ACCEPTED: "badge badge-emerald",
    REJECTED: "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { address } = useAccount();
  const connectedChainId = useChainId();
  const router = useRouter();
  const publicClient = usePublicClient();

  const [job, setJob] = useState<any>(null);
  const [me, setMe] = useState<any>(null);
  const [bid, setBid] = useState({ amount: "", proposalText: "" });
  const [milestones, setMilestones] = useState([{ description: "", amount: "", durationDays: "7" }]);
  const [proposalSent, setProposalSent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bidLoading, setBidLoading] = useState(false);
  const [acceptLoading, setAcceptLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [showDeployModal, setShowDeployModal] = useState(false);
  const [pendingBidId, setPendingBidId] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);
  const [deployStep, setDeployStep] = useState("");

  const { writeContractAsync } = useWriteContract();

  useEffect(() => {
    setMe(null);
    setLoading(true);
    Promise.all([
      api.get(`/jobs/${id}`),
      address ? api.get("/users/me").catch(() => null) : Promise.resolve(null),
    ]).then(([j, u]) => {
      if (u && !assertWalletSession(u, address)) {
        signOut();
        router.replace("/auth");
        return;
      }
      setJob(j);
      setMe(u);
      // Check if this freelancer already submitted a proposal
      if (u && j?.bids?.some((b: any) =>
        b.freelancer?.walletAddress?.toLowerCase() === u.walletAddress?.toLowerCase()
      )) {
        setProposalSent(true);
      }
    }).finally(() => setLoading(false));
  }, [id, address, router]);

  async function submitBid(e: React.FormEvent) {
    e.preventDefault();
    setBidLoading(true);
    setError("");
    try {
      const milestonesJson = milestones.map((m) => ({
        description: m.description,
        amount: parseFloat(m.amount),
        durationDays: parseInt(m.durationDays),
      }));
      await api.post("/bids", {
        jobId: id,
        amount: parseFloat(bid.amount),
        proposalText: bid.proposalText,
        milestonesJson,
      });
      const updated = await api.get(`/jobs/${id}`);
      setJob(updated);
      setProposalSent(true);
    } catch (e: any) {
      setError(e.message ?? "Failed to submit bid");
    } finally {
      setBidLoading(false);
    }
  }

  function addMilestone() {
    setMilestones([...milestones, { description: "", amount: "", durationDays: "7" }]);
  }

  function removeMilestone(idx: number) {
    if (milestones.length === 1) return;
    setMilestones(milestones.filter((_, i) => i !== idx));
  }

  function updateMilestone(idx: number, field: string, value: string) {
    setMilestones(milestones.map((m, i) => i === idx ? { ...m, [field]: value } : m));
  }

  async function acceptBid(bidId: string) {
    setAcceptLoading(bidId);
    setError("");
    try {
      const res = await api.post(`/bids/${bidId}/accept`, {});
      const acceptedBid = res?.bid;

      // Refresh job so the bid shows ACCEPTED and "Deploy Contract" button appears
      const updated = await api.get(`/jobs/${id}`).catch(() => null);
      if (updated) setJob(updated);

      if (acceptedBid?.contract?.escrowAddress) {
        router.push(`/contracts/${acceptedBid.contract.escrowAddress}`);
      } else {
        setShowDeployModal(true);
        setPendingBidId(bidId);
      }
    } catch (e: any) {
      setError(e.message || "Failed to accept bid");
    } finally {
      setAcceptLoading(null);
    }
  }

  function retryDeployContract(bidId: string) {
    setPendingBidId(bidId);
    setShowDeployModal(true);
    setError("");
    setDeployStep("");
  }

  async function deployContract() {
    if (!pendingBidId || !address || !publicClient) return;
    setDeploying(true);
    setError("");

    try {
      const chainConfig = await api.getChainConfig();
      const clientWallet = job.client?.walletAddress?.toLowerCase();

      if (clientWallet && address.toLowerCase() !== clientWallet) {
        setError(`Switch MetaMask to the client wallet ${job.client.walletAddress} before deploying.`);
        setDeploying(false);
        return;
      }

      if (connectedChainId !== chainConfig.chainId) {
        setError(`Wrong network. Switch MetaMask to chain ${chainConfig.chainId}.`);
        setDeploying(false);
        return;
      }

      const FACTORY    = chainConfig.factoryAddress as `0x${string}`;
      const USDC       = chainConfig.mockUSDC as `0x${string}`;
      const REGISTRY   = chainConfig.marketplaceRegistry as `0x${string}`;
      const ARBITRATOR = (chainConfig.arbitrator || "0x0000000000000000000000000000000000000000") as `0x${string}`;

      if (!FACTORY || FACTORY === "0x0000000000000000000000000000000000000000") {
        setError("Contract addresses not configured. Make sure the backend is running and has deployed contracts.");
        setDeploying(false);
        return;
      }

      // Re-fetch job to get the freshest bid data (avoids stale state issues)
      const freshJob = await api.get(`/jobs/${id}`).catch(() => null);
      const latestJob = freshJob ?? job;
      if (freshJob) setJob(freshJob);

      // Find the bid — prefer pendingBidId (set by Hire), fall back to first ACCEPTED bid
      const selectedBid: any =
        latestJob.bids?.find((b: any) => b.id === pendingBidId) ??
        latestJob.bids?.find((b: any) => b.status === "ACCEPTED" && !b.contract?.escrowAddress);

      if (!selectedBid) {
        setError("Could not find the accepted bid for this job. Refresh the page and try again.");
        setDeploying(false);
        return;
      }

      const milestones: any[] = selectedBid.milestonesJson ?? [];
      if (milestones.length === 0) {
        setError("This bid has no milestones defined. Ask the freelancer to include milestones in their proposal.");
        setDeploying(false);
        return;
      }

      // ── Step 1: Create an on-chain job entry in the registry ─────────────
      setDeployStep("Step 1/3: Registering job on-chain…");
      const createJobHash = await writeContractAsync({
        address: REGISTRY,
        abi: MARKETPLACE_REGISTRY_ABI,
        functionName: "createJob",
        args: [address],
      });

      setDeployStep("Waiting for job registration confirmation…");
      const jobReceipt = await publicClient.waitForTransactionReceipt({ hash: createJobHash });

      // Parse JobCreated event to get on-chain jobId
      let onChainJobId = BigInt(1);
      for (const log of jobReceipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: MARKETPLACE_REGISTRY_ABI,
            eventName: "JobCreated",
            data: log.data,
            topics: log.topics,
          });
          onChainJobId = (decoded.args as any).jobId as bigint;
          break;
        } catch {
          // not this event
        }
      }

      // ── Step 2: Deploy the MilestoneEscrow clone via factory ─────────────
      setDeployStep("Step 2/3: Deploying escrow contract…");
      const createEscrowHash = await writeContractAsync({
        address: FACTORY,
        abi: ESCROW_FACTORY_ABI,
        functionName: "createEscrow",
        args: [
          onChainJobId,
          address,
          selectedBid.freelancer.walletAddress as `0x${string}`,
          ARBITRATOR,
          USDC,
          milestones.map((m: any, i: number) => ({
            amount: parseUnits(String(m.amount ?? 0), 6),
            dueDate: BigInt(
              Math.floor(Date.now() / 1000) + (m.durationDays ?? 7) * 24 * 60 * 60,
            ),
            description: m.description ?? `Milestone ${i + 1}`,
          })),
        ],
      });

      setDeployStep("Waiting for escrow deployment confirmation…");
      const escrowReceipt = await publicClient.waitForTransactionReceipt({ hash: createEscrowHash });

      // Parse EscrowCreated event to get the deployed escrow address
      let escrowAddress = "";
      for (const log of escrowReceipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: ESCROW_FACTORY_ABI,
            eventName: "EscrowCreated",
            data: log.data,
            topics: log.topics,
          });
          escrowAddress = (decoded.args as any).escrowAddress as string;
          break;
        } catch {
          // not this event
        }
      }

      if (!escrowAddress) {
        setError("Could not parse escrow address from transaction. Check your wallet for the deployed contract.");
        setDeploying(false);
        return;
      }

      // ── Step 3: Save contract to backend ─────────────────────────────────
      // Use pendingBidId and the URL job id directly — never trust derived values
      setDeployStep("Step 3/3: Saving contract to database…");
      await api.post("/contracts", {
        bidId: pendingBidId,
        jobId: id,
        onChainJobId: onChainJobId.toString(),
        escrowAddress,
        totalAmount: String(selectedBid.amount),
        milestones: milestones.map((m: any, i: number) => ({
          index: i,
          amount: String(m.amount ?? 0),
          dueDate: new Date(
            Date.now() + (m.durationDays ?? 7) * 24 * 60 * 60 * 1000,
          ).toISOString(),
          description: m.description ?? `Milestone ${i + 1}`,
        })),
      });

      setDeployStep("");
      router.push(`/contracts/${escrowAddress}`);
    } catch (e: any) {
      setError(e.shortMessage ?? e.message ?? "Failed to deploy contract");
      setDeployStep("");
      setDeploying(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-4">
        <div className="skeleton h-8 w-1/2" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-3/4" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center">
        <p className="text-4xl mb-4">🔍</p>
        <p className="text-[#94a3b8]">Job not found.</p>
      </div>
    );
  }

  const isClient = me?.id === job.clientId;
  const isFreelancer = me?.role === "FREELANCER";

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      {/* Job card */}
      <div className="card p-6 mb-6">
        <div className="flex justify-between items-start gap-4 mb-4">
          <h1 className="font-display text-2xl font-bold text-[#e2e8f0] leading-tight">
            {job.title}
          </h1>
          <span className="font-display font-bold text-amber-400 text-2xl shrink-0">
            ${Number(job.budget).toFixed(0)}
          </span>
        </div>

        <p className="text-[#94a3b8] leading-relaxed mb-5">{job.description}</p>

        <div className="flex gap-1.5 flex-wrap mb-4">
          {job.skills.map((s: string) => (
            <span key={s} className="badge badge-gray">{s}</span>
          ))}
        </div>

        <div className="flex items-center gap-4 flex-wrap pt-4 border-t border-[#1c2333]">
          <span className={statusBadge(job.status)}>{job.status}</span>
          <span className="text-xs text-[#475569]">{job.category}</span>
          <span className="text-xs text-[#475569]">
            Posted by{" "}
            <span className="text-[#94a3b8]">
              {job.client?.displayName ?? job.client?.walletAddress?.slice(0, 10) + "…"}
            </span>
          </span>
        </div>
      </div>

      {/* Bids — visible to client */}
      {isClient && job.bids?.length > 0 && (
        <div className="mb-6">
          <h2 className="section-title mb-4">
            Proposals <span className="text-amber-400 font-mono text-base">({job.bids.length})</span>
          </h2>
          <div className="space-y-3">
            {job.bids.map((b: any) => (
              <div key={b.id} className="card p-5">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <p className="font-medium text-[#e2e8f0] truncate">
                        {b.freelancer?.displayName ?? b.freelancer?.walletAddress?.slice(0, 10) + "…"}
                      </p>
                      <span className={bidStatusBadge(b.status)}>{b.status}</span>
                    </div>
                    <p className="text-[#94a3b8] text-sm leading-relaxed mb-2">{b.proposalText}</p>
                    <p className="font-display font-bold text-amber-400">
                      ${Number(b.amount).toFixed(2)}
                    </p>
                    {b.milestonesJson?.length > 0 && (
                      <p className="text-xs text-[#475569] mt-1">
                        {b.milestonesJson.length} milestone{b.milestonesJson.length > 1 ? "s" : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 shrink-0">
                    {b.status === "PENDING" && job.status === "OPEN" && (
                      <button
                        onClick={() => acceptBid(b.id)}
                        disabled={acceptLoading === b.id}
                        className="btn-success disabled:opacity-50"
                      >
                        {acceptLoading === b.id ? "Accepting..." : "Hire"}
                      </button>
                    )}
                    {b.status === "ACCEPTED" && !b.contract?.escrowAddress && (
                      <button
                        onClick={() => retryDeployContract(b.id)}
                        className="btn-primary"
                      >
                        Deploy Contract
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Proposal already submitted — visible to the freelancer who bid */}
      {isFreelancer && proposalSent && (() => {
        const myBid = job.bids?.find((b: any) =>
          b.freelancer?.walletAddress?.toLowerCase() === me?.walletAddress?.toLowerCase()
        );
        return (
          <div className="card p-6 border border-emerald-500/30 bg-emerald-500/5">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-2xl">✅</span>
              <div>
                <h2 className="font-display font-bold text-emerald-400 text-lg">Proposal Submitted</h2>
                <p className="text-[#94a3b8] text-sm">Your proposal is under review by the client.</p>
              </div>
              {myBid && <span className={`ml-auto ${bidStatusBadge(myBid.status)}`}>{myBid.status}</span>}
            </div>
            {myBid && (
              <div className="space-y-3 pt-4 border-t border-[#1c2333]">
                <div className="flex justify-between text-sm">
                  <span className="text-[#475569]">Your bid</span>
                  <span className="font-display font-bold text-amber-400">${Number(myBid.amount).toFixed(2)}</span>
                </div>
                {myBid.proposalText && (
                  <p className="text-[#94a3b8] text-sm leading-relaxed">{myBid.proposalText}</p>
                )}
                {myBid.milestonesJson?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-[#475569] font-medium uppercase tracking-wide">Milestones</p>
                    {myBid.milestonesJson.map((m: any, i: number) => (
                      <div key={i} className="flex justify-between text-xs bg-[#0e1219] rounded-lg px-3 py-2">
                        <span className="text-[#94a3b8]">{m.description}</span>
                        <span className="text-amber-400 font-mono">${m.amount} · {m.durationDays}d</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Submit bid — visible to freelancers on open jobs who haven't bid yet */}
      {isFreelancer && job.status === "OPEN" && !proposalSent && (
        <div className="card p-6">
          <h2 className="section-title mb-5">Submit a Proposal</h2>
          <form onSubmit={submitBid} className="space-y-4">
            <div>
              <label className="label">Bid Amount (USD)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94a3b8] font-mono text-sm">$</span>
                <input
                  type="number"
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  value={bid.amount}
                  onChange={(e) => setBid({ ...bid, amount: e.target.value })}
                  required
                  className="input pl-8"
                />
              </div>
            </div>

            <div>
              <label className="label">Your Proposal</label>
              <textarea
                rows={4}
                placeholder="Describe your approach, relevant experience, and why you're the right fit…"
                value={bid.proposalText}
                onChange={(e) => setBid({ ...bid, proposalText: e.target.value })}
                required
                className="input resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="label mb-0">Milestones</label>
                <button
                  type="button"
                  onClick={addMilestone}
                  className="text-xs text-amber-400 hover:text-amber-300 transition-colors font-medium"
                >
                  + Add Milestone
                </button>
              </div>
              <div className="space-y-3">
                {milestones.map((m, idx) => (
                  <div key={idx} className="bg-[#0e1219] border border-[#1c2333] rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-[#475569] font-medium">Milestone {idx + 1}</span>
                      {milestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMilestone(idx)}
                          className="text-xs text-rose-400 hover:text-rose-300 transition-colors"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Description (e.g. Design mockups)"
                      value={m.description}
                      onChange={(e) => updateMilestone(idx, "description", e.target.value)}
                      required
                      className="input text-sm py-2"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8] text-sm">$</span>
                        <input
                          type="number"
                          placeholder="Amount"
                          min="0"
                          step="0.01"
                          value={m.amount}
                          onChange={(e) => updateMilestone(idx, "amount", e.target.value)}
                          required
                          className="input text-sm py-2 pl-7"
                        />
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          placeholder="Duration (days)"
                          min="1"
                          value={m.durationDays}
                          onChange={(e) => updateMilestone(idx, "durationDays", e.target.value)}
                          required
                          className="input text-sm py-2 pr-10"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] text-xs">days</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {error && (
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3">
                <p className="text-rose-400 text-sm">{error}</p>
              </div>
            )}

            <button type="submit" disabled={bidLoading} className="btn-primary w-full py-3">
              {bidLoading ? (
                <span className="flex items-center gap-2 justify-center">
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  Submitting…
                </span>
              ) : (
                "Submit Proposal"
              )}
            </button>
          </form>
        </div>
      )}

      {/* Not signed in */}
      {!address && (
        <div className="card p-6 text-center">
          <p className="text-[#94a3b8] mb-4">Connect your wallet to submit a proposal.</p>
          <a href="/auth" className="btn-outline inline-flex">Connect Wallet</a>
        </div>
      )}

      {/* Deploy Contract Modal */}
      {showDeployModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="card p-6 max-w-md w-full mx-4">
            <h3 className="font-display text-xl font-bold text-[#e2e8f0] mb-3">
              Create Smart Contract
            </h3>
            <p className="text-[#94a3b8] text-sm mb-4">
              Deploy a milestone-based escrow contract on-chain to secure this project's payments.
            </p>

            <div className="bg-[#0e1219] border border-[#1c2333] rounded-lg p-4 mb-4 space-y-1.5">
              <p className="text-xs text-[#475569] font-medium mb-2">What happens:</p>
              <p className="text-xs text-[#94a3b8]">1. Register job on the Marketplace Registry</p>
              <p className="text-xs text-[#94a3b8]">2. Deploy a MilestoneEscrow clone contract</p>
              <p className="text-xs text-[#94a3b8]">3. Fund with USDC — payments release on milestone approval</p>
            </div>

            {deployStep && (
              <div className="mb-4 flex items-center gap-2 text-sm text-cyan-400">
                <span className="w-4 h-4 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin shrink-0" />
                {deployStep}
              </div>
            )}

            {error && (
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2 mb-4">
                <p className="text-rose-400 text-xs">{error}</p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => { setShowDeployModal(false); setError(""); setDeployStep(""); }}
                className="btn-outline flex-1"
                disabled={deploying}
              >
                Cancel
              </button>
              <button
                onClick={deployContract}
                disabled={deploying}
                className="btn-primary flex-1"
              >
                {deploying ? (
                  <span className="flex items-center gap-2 justify-center">
                    <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    Deploying…
                  </span>
                ) : (
                  "Deploy Contract"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
