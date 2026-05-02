"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

function statusBadge(status: string) {
  const map: Record<string, string> = {
    OPEN: "badge badge-amber",
    HIRED: "badge badge-cyan",
    IN_PROGRESS: "badge badge-cyan",
    COMPLETED: "badge badge-emerald",
    CANCELLED: "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

export default function ClientDashboard() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api.get("/jobs?status=OPEN").catch(() => []),
      api.get("/jobs?status=HIRED").catch(() => []),
    ]).then(([openJobs, hiredJobs]) => {
      if (cancelled) return;
      const uniqueJobs = [...openJobs, ...hiredJobs].filter(
        (job, index, all) => all.findIndex((item) => item.id === job.id) === index,
      );
      setJobs(uniqueJobs);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const totalBudget = jobs.reduce((s, j) => s + Number(j.budget), 0);
  const openJobs = jobs.filter((j) => j.status === "OPEN").length;
  const activeContracts = jobs.filter((j) => j.escrowAddress).length;

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#e2e8f0]">Client Dashboard</h1>
          <p className="text-[#94a3b8] text-sm mt-1">Manage your posted jobs and contracts</p>
        </div>
        <Link href="/jobs/new" className="btn-primary">
          + Post New Job
        </Link>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: "Posted Jobs", value: jobs.length, color: "text-[#e2e8f0]" },
          { label: "Open Jobs", value: openJobs, color: "text-amber-400" },
          { label: "Active Contracts", value: activeContracts, color: "text-cyan-400" },
        ].map((stat) => (
          <div key={stat.label} className="card p-5 text-center">
            <p className={`font-display text-3xl font-bold ${stat.color} mb-1`}>{stat.value}</p>
            <p className="text-[#94a3b8] text-sm">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Jobs table */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="section-title">My Posted Jobs</h2>
        {!loading && jobs.length > 0 && (
          <p className="text-xs text-[#475569]">
            Total budget: <span className="text-amber-400 font-mono">${totalBudget.toFixed(0)}</span>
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
      ) : jobs.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-4xl mb-4">📋</p>
          <p className="text-[#94a3b8] mb-4">No jobs posted yet.</p>
          <Link href="/jobs/new" className="btn-outline inline-flex">
            Post your first job
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div key={job.id} className="card card-hover flex items-center gap-4 p-4">
              {/* Job info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <p className="font-medium text-[#e2e8f0] truncate">{job.title}</p>
                  <span className={statusBadge(job.status)}>{job.status}</span>
                </div>
                <p className="text-sm text-[#475569]">
                  <span className="text-amber-400 font-mono">${Number(job.budget).toFixed(0)}</span>
                  {" · "}
                  {job.category}
                  {job.bids?.length > 0 && (
                    <span className="text-[#94a3b8]"> · {job.bids.length} proposal{job.bids.length !== 1 ? "s" : ""}</span>
                  )}
                </p>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 shrink-0">
                <Link href={`/jobs/${job.id}`} className="btn-ghost text-sm px-3 py-1.5">
                  View Bids
                </Link>
                {job.escrowAddress && (
                  <Link href={`/contracts/${job.escrowAddress}`} className="btn-outline text-sm px-3 py-1.5">
                    Contract
                  </Link>
                )}
                {job.status === "HIRED" && (
                  <Link href="/messages" className="btn-outline text-sm px-3 py-1.5">
                    💬 Message
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
