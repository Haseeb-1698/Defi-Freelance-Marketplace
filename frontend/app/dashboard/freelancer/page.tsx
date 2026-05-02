"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

function bidBadge(status: string) {
  const map: Record<string, string> = {
    PENDING: "badge badge-amber",
    ACCEPTED: "badge badge-emerald",
    REJECTED: "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

export default function FreelancerDashboard() {
  const [bids, setBids] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/bids/my").then(setBids).finally(() => setLoading(false));
  }, []);

  const pending = bids.filter((b) => b.status === "PENDING").length;
  const accepted = bids.filter((b) => b.status === "ACCEPTED").length;
  const totalEarned = bids
    .filter((b) => b.status === "ACCEPTED")
    .reduce((s, b) => s + Number(b.amount), 0);

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#e2e8f0]">Freelancer Dashboard</h1>
          <p className="text-[#94a3b8] text-sm mt-1">Track your proposals and active contracts</p>
        </div>
        <Link href="/jobs" className="btn-outline">
          Browse Jobs
        </Link>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: "Proposals Sent", value: bids.length, color: "text-[#e2e8f0]" },
          { label: "Pending Review", value: pending, color: "text-amber-400" },
          { label: "Accepted", value: accepted, color: "text-emerald-400" },
        ].map((stat) => (
          <div key={stat.label} className="card p-5 text-center">
            <p className={`font-display text-3xl font-bold ${stat.color} mb-1`}>{stat.value}</p>
            <p className="text-[#94a3b8] text-sm">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Proposals list */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="section-title">My Proposals</h2>
        {accepted > 0 && (
          <p className="text-xs text-[#475569]">
            Accepted value:{" "}
            <span className="text-emerald-400 font-mono">${totalEarned.toFixed(0)}</span>
          </p>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card p-4 space-y-2">
              <div className="skeleton h-4 w-1/2" />
              <div className="skeleton h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : bids.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-4xl mb-4">✍️</p>
          <p className="text-[#94a3b8] mb-4">No proposals yet.</p>
          <Link href="/jobs" className="btn-outline inline-flex">
            Browse available jobs
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {bids.map((bid) => {
            const escrowAddress = bid.contract?.escrowAddress ?? bid.job?.escrowAddress;

            return (
            <div key={bid.id} className="card card-hover flex items-center gap-4 p-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <p className="font-medium text-[#e2e8f0] truncate">
                    {bid.job?.title ?? "Untitled Job"}
                  </p>
                  <span className={bidBadge(bid.status)}>{bid.status}</span>
                </div>
                <p className="text-sm text-[#475569]">
                  Your bid:{" "}
                  <span className="text-amber-400 font-mono">${Number(bid.amount).toFixed(2)}</span>
                  {bid.job?.category && ` · ${bid.job.category}`}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Link href={`/jobs/${bid.jobId}`} className="btn-ghost text-sm px-3 py-1.5">
                  View Job
                </Link>
                {bid.status === "ACCEPTED" && (
                  <Link href="/messages" className="btn-outline text-sm px-3 py-1.5">
                    💬 Message Client
                  </Link>
                )}
                {escrowAddress && (
                  <Link
                    href={`/contracts/${escrowAddress}`}
                    className="btn-outline text-sm px-3 py-1.5"
                  >
                    Contract
                  </Link>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
