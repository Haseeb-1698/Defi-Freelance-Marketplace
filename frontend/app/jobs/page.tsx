"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

interface Job {
  id: string;
  title: string;
  description: string;
  budget: string;
  category: string;
  skills: string[];
  status: string;
  client: { displayName: string | null; walletAddress: string };
  createdAt: string;
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    OPEN: "badge badge-amber",
    IN_PROGRESS: "badge badge-cyan",
    COMPLETED: "badge badge-emerald",
    CANCELLED: "badge badge-rose",
  };
  return map[status] ?? "badge badge-gray";
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/jobs?search=${encodeURIComponent(search)}`)
      .then(setJobs)
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#e2e8f0]">Browse Jobs</h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            {loading ? "Loading…" : `${jobs.length} job${jobs.length !== 1 ? "s" : ""} available`}
          </p>
        </div>
        <Link href="/jobs/new" className="btn-primary">
          + Post a Job
        </Link>
      </div>

      {/* Search */}
      <div className="relative mb-8">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#475569] text-sm">⌕</span>
        <input
          type="text"
          placeholder="Search by title, skill, or category…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input pl-10"
        />
      </div>

      {/* Job list */}
      {loading ? (
        <div className="space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card p-5 space-y-3">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-4/5" />
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-4xl mb-4">🔍</p>
          <p className="text-[#94a3b8] mb-4">No jobs found{search ? ` for "${search}"` : ""}.</p>
          <Link href="/jobs/new" className="btn-outline inline-flex">
            Be the first to post one
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Link key={job.id} href={`/jobs/${job.id}`}>
              <div className="card card-hover card-accent p-5 group">
                <div className="flex justify-between items-start mb-2 gap-4">
                  <h2 className="font-semibold text-[#e2e8f0] group-hover:text-amber-400 transition-colors">
                    {job.title}
                  </h2>
                  <span className="font-display font-bold text-amber-400 text-lg shrink-0">
                    ${Number(job.budget).toFixed(0)}
                  </span>
                </div>

                <p className="text-[#94a3b8] text-sm line-clamp-2 mb-4 leading-relaxed">
                  {job.description}
                </p>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex gap-1.5 flex-wrap">
                    {job.skills.slice(0, 5).map((s) => (
                      <span key={s} className="badge badge-gray text-xs">{s}</span>
                    ))}
                    {job.skills.length > 5 && (
                      <span className="badge badge-gray text-xs">+{job.skills.length - 5}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className={statusBadge(job.status)}>{job.status}</span>
                    <span className="text-xs text-[#475569]">
                      {job.client.displayName ?? job.client.walletAddress.slice(0, 8) + "…"}
                      {" · "}
                      {job.category}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
