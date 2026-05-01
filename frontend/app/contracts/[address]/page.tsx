"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount, useWriteContract } from "wagmi";
import { parseUnits, keccak256, toBytes } from "viem";
import { api } from "@/lib/api";
import { MILESTONE_ESCROW_ABI, ERC20_ABI } from "@/lib/abis";

const MILESTONE_STATES = ["Pending", "Submitted", "Approved", "Paid", "Disputed", "Resolved"];

function milestoneBadge(state: string) {
  const map: Record<string, string> = {
    Pending: "badge badge-gray",
    Submitted: "badge badge-cyan",
    Approved: "badge badge-emerald",
    Paid: "badge badge-emerald",
    Disputed: "badge badge-rose",
    Resolved: "badge badge-purple",
  };
  return map[state] ?? "badge badge-gray";
}

function contractBadge(status: string) {
  const map: Record<string, string> = {
    CREATED: "badge badge-amber",
    FUNDED: "badge badge-cyan",
    COMPLETED: "badge badge-emerald",
    DISPUTED: "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

export default function ContractPage() {
  const { address: escrowAddress } = useParams<{ address: string }>();
  const { address: wallet } = useAccount();
  const router = useRouter();
  const [contract, setContract] = useState<any>(null);
  const [usdcAddress, setUsdcAddress] = useState<string>("");
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [txLoading, setTxLoading] = useState<string | null>(null);
  const [conversations, setConversations] = useState<any[]>([]);

  const { writeContractAsync } = useWriteContract();

  useEffect(() => {
    Promise.all([
      api.get(`/contracts/${escrowAddress}`),
      wallet ? api.get("/users/me").catch(() => null) : Promise.resolve(null),
      wallet ? api.get("/messaging/conversations").then((c: any[]) => setConversations(c)).catch(() => null) : Promise.resolve(null),
    ]).then(([c, u]) => {
      setContract(c);
      setMe(u);
    }).finally(() => setLoading(false));
  }, [escrowAddress, wallet]);

  async function fund() {
    if (!usdcAddress) return;
    setTxLoading("fund");
    try {
      const total = contract.milestones.reduce((s: number, m: any) => s + Number(m.amount), 0);
      await writeContractAsync({
        address: usdcAddress as `0x${string}`,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [escrowAddress as `0x${string}`, parseUnits(total.toString(), 6)],
      });
      await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "fund",
      });
      setContract({ ...contract, status: "FUNDED" });
    } finally {
      setTxLoading(null);
    }
  }

  async function submitDeliverable(index: number, uri: string) {
    setTxLoading(`submit-${index}`);
    try {
      const hash = keccak256(toBytes(uri));
      await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "submitDeliverable",
        args: [BigInt(index), uri, hash],
      });
      setContract({
        ...contract,
        milestones: contract.milestones.map((m: any) =>
          m.index === index ? { ...m, status: 1 } : m,
        ),
      });
    } finally {
      setTxLoading(null);
    }
  }

  async function approveMilestone(index: number) {
    setTxLoading(`approve-${index}`);
    try {
      await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "approveMilestone",
        args: [BigInt(index)],
      });
      setContract({
        ...contract,
        milestones: contract.milestones.map((m: any) =>
          m.index === index ? { ...m, status: 3 } : m,
        ),
      });
    } finally {
      setTxLoading(null);
    }
  }

  async function openDispute(index: number, reasonURI: string) {
    setTxLoading(`dispute-${index}`);
    try {
      await writeContractAsync({
        address: escrowAddress as `0x${string}`,
        abi: MILESTONE_ESCROW_ABI,
        functionName: "openDispute",
        args: [BigInt(index), reasonURI],
      });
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

  const isClient =
    me?.walletAddress?.toLowerCase() ===
    contract.bid?.job?.client?.walletAddress?.toLowerCase();
  const isFreelancer = !isClient && !!me;

  const totalAmount = contract.milestones.reduce(
    (s: number, m: any) => s + Number(m.amount),
    0,
  );
  const paidAmount = contract.milestones
    .filter((m: any) => MILESTONE_STATES[m.status] === "Paid" || MILESTONE_STATES[m.status] === "Approved")
    .reduce((s: number, m: any) => s + Number(m.amount), 0);

  const convId = contract.bid?.jobId
    ? conversations.find((c) => c.jobId === contract.bid.jobId)?.id
    : null;

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4 mb-2">
          <h1 className="font-display text-2xl font-bold text-[#e2e8f0]">Escrow Contract</h1>
          <span className={contractBadge(contract.status)}>{contract.status}</span>
        </div>
        <p className="font-mono text-xs text-[#475569] mb-4">{escrowAddress}</p>

        <div className="card p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-[#94a3b8]">Escrow Progress</span>
            <span className="text-[#e2e8f0] font-mono">
              ${paidAmount.toFixed(0)} / ${totalAmount.toFixed(0)}
            </span>
          </div>
          <div className="h-2 bg-[#14b826] rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all duration-700"
              style={{ width: totalAmount > 0 ? `${(paidAmount / totalAmount) * 100}%` : "0%" }}
            />
          </div>
        </div>
      </div>

      {/* Messages + Contract Info Row */}
      <div className="flex gap-3 mb-6">
        {convId ? (
          <button
            onClick={() => router.push("/messages")}
            className="btn-outline flex items-center gap-2"
          >
            💬 Message Freelancer
          </button>
        ) : (
          <button
            onClick={() => router.push("/messages")}
            className="btn-outline flex items-center gap-2"
          >
            💬 Open Messages
          </button>
        )}
        <div className="flex-1" />
        {isClient && contract.status !== "COMPLETED" && (
          <span className="text-xs text-[#475569] self-center">
            After funding, review deliverables and approve milestones to release payment
          </span>
        )}
        {isFreelancer && contract.status === "FUNDED" && (
          <span className="text-xs text-[#475569] self-center">
            Upload your work files below, then submit each milestone for review
          </span>
        )}
      </div>

      {/* Fund escrow button */}
      {isClient && contract.status === "CREATED" && (
        <div className="mb-6 card p-5 border border-amber-500/20">
          <h3 className="font-medium text-amber-400 mb-2">1. Fund the Escrow</h3>
          <p className="text-xs text-[#94a3b8] mb-4">
            This approves ${totalAmount.toFixed(2)} USDC to the escrow contract. The funds are held
            on-chain and released only when you approve each milestone.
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
        {contract.milestones.map((m: any, idx: number) => {
          const stateName = MILESTONE_STATES[m.status] ?? String(m.status);
          return (
            <div key={m.id} className="card p-5">
              <div className="flex justify-between items-start gap-4 mb-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#475569] bg-[#14b826] px-2 py-0.5 rounded">
                    #{idx + 1}
                  </span>
                  <h3 className="font-medium text-[#e2e8f0]">{m.description}</h3>
                </div>
                <span className={milestoneBadge(stateName)}>{stateName}</span>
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
              {isFreelancer && stateName === "Pending" && contract.status === "FUNDED" && (
                <FileSubmitForm
                  milestoneIndex={m.index}
                  onSubmit={(uri) => submitDeliverable(m.index, uri)}
                  loading={txLoading === `submit-${m.index}`}
                />
              )}

              {/* Client: approve or dispute */}
              {isClient && stateName === "Submitted" && (
                <div className="mt-4 p-4 bg-[#14b826]/30 rounded-lg">
                  <p className="text-sm text-[#94a3b8] mb-3">
                    Freelancer has submitted their work. Review the deliverable above, then
                    approve to release payment or open a dispute if there are issues.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => approveMilestone(m.index)}
                      disabled={txLoading === `approve-${m.index}`}
                      className="btn-success"
                    >
                      {txLoading === `approve-${m.index}` ? "Approving…" : "Approve & Release Payment"}
                    </button>
                    <button
                      onClick={() => {
                        const reason = prompt("Dispute reason (IPFS CID or description):");
                        if (reason) openDispute(m.index, reason);
                      }}
                      disabled={txLoading === `dispute-${m.index}`}
                      className="btn-danger"
                    >
                      Open Dispute
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
      setUploadProgress(`Uploaded! CID: ${cid.slice(0, 12)}…`);
      setTimeout(() => {
        onSubmit(cid);
        setUploading(false);
        setUploadProgress("");
      }, 1000);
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
          disabled={uploading}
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
          onClick={() => {
            if (manualCid) onSubmit(manualCid);
          }}
          disabled={!manualCid || loading}
          className="btn-primary text-sm px-4 py-2 disabled:opacity-40"
        >
          Submit
        </button>
      </div>
      {uploadProgress && (
        <p className="text-xs text-[#94a3b8]">{uploadProgress}</p>
      )}
    </div>
  );
}