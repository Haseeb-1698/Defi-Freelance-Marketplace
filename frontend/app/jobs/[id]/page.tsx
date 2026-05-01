"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount, useWriteContract } from "wagmi";
import { parseUnits } from "viem";
import { api } from "@/lib/api";
import { ESCROW_FACTORY_ABI } from "@/lib/abis";

function statusBadge(status: string) {
  const map: Record<string, string> = {
    OPEN: "badge badge-amber",
    IN_PROGRESS: "badge badge-cyan",
    COMPLETED: "badge badge-emerald",
    CANCELLED: "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

function bidStatusBadge(status: string) {
  const map: Record<string, string> = {
    PENDING: "badge badge-amber",
    ACCEPTED: "badge badge-emerald",
    REJECTED: "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { address } = useAccount();
  const router = useRouter();
  const [job, setJob] = useState<any>(null);
  const [me, setMe] = useState<any>(null);
  const [bid, setBid] = useState({ amount: "", proposalText: "", milestones: "" });
  const [loading, setLoading] = useState(true);
  const [bidLoading, setBidLoading] = useState(false);
  const [acceptLoading, setAcceptLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api.get(`/jobs/${id}`),
      address ? api.get("/users/me").catch(() => null) : Promise.resolve(null),
    ]).then(([j, u]) => {
      setJob(j);
      setMe(u);
    }).finally(() => setLoading(false));
  }, [id, address]);

  async function submitBid(e: React.FormEvent) {
    e.preventDefault();
    setBidLoading(true);
    setError("");
    try {
      await api.post("/bids", {
        jobId: id,
        amount: parseFloat(bid.amount),
        proposalText: bid.proposalText,
        milestonesJson: bid.milestones ? JSON.parse(bid.milestones) : [],
      });
      router.refresh();
    } catch (e: any) {
      setError(e.message ?? "Failed to submit bid");
    } finally {
      setBidLoading(false);
    }
  }

  async function acceptBid(bidId: string) {
    setAcceptLoading(bidId);
    try {
      const res = await api.post(`/bids/${bidId}/accept`, {});
      const acceptedBid = res?.bid;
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

  const [showDeployModal, setShowDeployModal] = useState(false);
  const [pendingBidId, setPendingBidId] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);
  const { writeContractAsync } = useWriteContract();

  async function deployContract() {
    if (!pendingBidId || !address) return;
    setDeploying(true);
    setError("");
    try {
      const bid = job.bids.find((b: any) => b.id === pendingBidId);
      const milestones = bid.milestonesJson || [];
      
      const chainConfig = await api.getChainConfig();
      const FACTORY = chainConfig.factoryAddress as `0x${string}`;
      const USDC = chainConfig.mockUSDC as `0x${string}`;
      
      if (!FACTORY || FACTORY === "0x0000000000000000000000000000000000000000") {
        setError("Contract addresses not configured. Please update .env.local with deployed contract addresses.");
        setDeploying(false);
        return;
      }

      await writeContractAsync({
        address: FACTORY,
        abi: ESCROW_FACTORY_ABI,
        functionName: "createEscrow",
        args: [
          BigInt(job.id),
          address,
          bid.freelancer.walletAddress,
          "0x0000000000000000000000000000000000000001",
          USDC,
          milestones.map((m: any, i: number) => ({
            amount: parseUnits(String(m.amount || 0), 6),
            dueDate: BigInt(Math.floor(Date.now() / 1000) + (m.durationDays || 7) * 24 * 60 * 60),
            description: m.description || `Milestone ${i + 1}`,
          })),
        ],
      });
      
      setError("Transaction submitted. Enter the contract address from your wallet transaction:");
      setDeploying(false);
      setWaitingForAddress(true);
    } catch (e: any) {
      setError(e.message || "Failed to deploy contract");
      setDeploying(false);
    }
  }

  const [waitingForAddress, setWaitingForAddress] = useState(false);
  const [manualAddress, setManualAddress] = useState("");

  async function saveContract() {
    if (!manualAddress || !manualAddress.startsWith("0x")) {
      setError("Please enter a valid contract address");
      return;
    }
    try {
      const bid = job.bids.find((b: any) => b.id === pendingBidId);
      const milestones = bid?.milestonesJson || [];
      
      await api.post("/contracts", {
        bidId: pendingBidId,
        jobId: bid.jobId,
        escrowAddress: manualAddress,
        totalAmount: bid?.amount || "0",
        milestones: milestones.map((m: any, i: number) => ({
          index: i,
          amount: m.amount,
          dueDate: new Date(Date.now() + (m.durationDays || 7) * 24 * 60 * 60 * 1000).toISOString(),
          description: m.description,
        })),
      });
      router.push(`/contracts/${manualAddress}`);
    } catch (e: any) {
      setError(e.message || "Failed to save contract");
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

        <div className="divider pt-4 flex items-center gap-4 flex-wrap">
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
                  </div>

                  {b.status === "PENDING" && job.status === "OPEN" && (
                    <button
                      onClick={() => acceptBid(b.id)}
                      disabled={acceptLoading === b.id}
                      className="btn-success shrink-0 disabled:opacity-50"
                    >
                      {acceptLoading === b.id ? "Accepting..." : "Hire"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submit bid — visible to freelancers on open jobs */}
      {isFreelancer && job.status === "OPEN" && (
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
                rows={5}
                placeholder="Describe your approach, relevant experience, and why you're the right fit…"
                value={bid.proposalText}
                onChange={(e) => setBid({ ...bid, proposalText: e.target.value })}
                required
                className="input resize-none"
              />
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
            {!waitingForAddress ? (
              <>
                <h3 className="font-display text-xl font-bold text-[#e2e8f0] mb-3">
                  Create Smart Contract
                </h3>
                <p className="text-[#94a3b8] text-sm mb-4">
                  Deploy an escrow contract on the blockchain to secure payments for this project.
                  The contract will hold funds and release them as milestones are completed.
                </p>
                <div className="bg-[#141926] rounded-lg p-4 mb-4">
                  <p className="text-xs text-[#475569] mb-2">What happens:</p>
                  <ul className="text-xs text-[#94a3b8] space-y-1">
                    <li>• A smart contract is deployed on Sepolia</li>
                    <li>• You fund the contract with USDC</li>
                    <li>• Payments release as milestones are approved</li>
                  </ul>
                </div>
                {error && (
                  <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2 mb-4">
                    <p className="text-rose-400 text-xs">{error}</p>
                  </div>
                )}
                <div className="flex gap-3">
                  <button
                    onClick={() => { setShowDeployModal(false); setError(""); }}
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
              </>
            ) : (
              <>
                <h3 className="font-display text-xl font-bold text-[#e2e8f0] mb-3">
                  Enter Contract Address
                </h3>
                <p className="text-[#94a3b8] text-sm mb-4">
                  After deploying, your wallet will show a transaction. Copy the deployed contract 
                  address from the transaction details and paste it below.
                </p>
                <div className="mb-4">
                  <label className="label">Contract Address</label>
                  <input
                    type="text"
                    value={manualAddress}
                    onChange={(e) => setManualAddress(e.target.value)}
                    placeholder="0x..."
                    className="input font-mono text-sm"
                  />
                </div>
                {error && (
                  <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2 mb-4">
                    <p className="text-rose-400 text-xs">{error}</p>
                  </div>
                )}
                <div className="flex gap-3">
                  <button
                    onClick={() => { setShowDeployModal(false); setWaitingForAddress(false); setError(""); }}
                    className="btn-outline flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={saveContract}
                    disabled={!manualAddress}
                    className="btn-primary flex-1"
                  >
                    Save & View Contract
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
