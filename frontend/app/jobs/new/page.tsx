"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { api } from "@/lib/api";
import { assertWalletSession, isSignedInAs, signOut } from "@/lib/siwe";

const CATEGORIES = [
  "Web Development",
  "Mobile Development",
  "Smart Contract / Solidity",
  "UI/UX Design",
  "Data Science",
  "DevOps",
  "Content Writing",
  "Other",
];

export default function NewJobPage() {
  const router = useRouter();
  const { address } = useAccount();

  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    setRole(null);
    if (!isSignedInAs(address)) { router.replace("/auth"); return; }
    
    api.get("/users/me")
      .then((u) => {
        if (!assertWalletSession(u, address)) {
          signOut();
          router.replace("/auth");
          return;
        }
        setRole(u?.role);
        if (u?.role === "FREELANCER") {
          router.replace("/jobs");
        }
      })
      .catch(() => router.replace("/auth"));
  }, [address, router]);

  const [form, setForm] = useState({
    title: "",
    description: "",
    budget: "",
    category: "",
    skills: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function set(key: string, val: string) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const job = await api.post("/jobs", {
        title: form.title,
        description: form.description,
        budget: parseFloat(form.budget),
        category: form.category,
        skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
      });
      router.push(`/jobs/${job.id}`);
    } catch (e: any) {
      setError(e.message ?? "Failed to post job");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-[#e2e8f0] mb-2">Post a New Job</h1>
        <p className="text-[#94a3b8] text-sm">
          Describe your project clearly to attract the best freelancers.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Title */}
        <div>
          <label className="label">Job Title</label>
          <input
            type="text"
            placeholder="e.g. Build a DeFi dashboard with wagmi"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            required
            className="input"
          />
        </div>

        {/* Category */}
        <div>
          <label className="label">Category</label>
          <select
            value={form.category}
            onChange={(e) => set("category", e.target.value)}
            required
            className="input appearance-none bg-[#141926]"
          >
            <option value="" disabled>Select a category…</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* Budget */}
        <div>
          <label className="label">Budget (USD)</label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94a3b8] font-mono text-sm">$</span>
            <input
              type="number"
              placeholder="500"
              min="1"
              step="0.01"
              value={form.budget}
              onChange={(e) => set("budget", e.target.value)}
              required
              className="input pl-8"
            />
          </div>
          <p className="text-xs text-[#475569] mt-1.5">
            This will be the total USDC locked in the escrow contract.
          </p>
        </div>

        {/* Skills */}
        <div>
          <label className="label">Required Skills</label>
          <input
            type="text"
            placeholder="React, Solidity, TypeScript, wagmi"
            value={form.skills}
            onChange={(e) => set("skills", e.target.value)}
            className="input"
          />
          <p className="text-xs text-[#475569] mt-1.5">Comma-separated list of skills.</p>
        </div>

        {/* Description */}
        <div>
          <label className="label">Description</label>
          <textarea
            rows={6}
            placeholder="Describe the project in detail. Include deliverables, timeline expectations, and any technical requirements…"
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            required
            className="input resize-none"
          />
        </div>

        {/* Error */}
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3">
            <p className="text-rose-400 text-sm">{error}</p>
          </div>
        )}

        {/* Submit */}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
          {loading ? (
            <span className="flex items-center gap-2 justify-center">
              <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              Posting…
            </span>
          ) : (
            "Post Job"
          )}
        </button>
      </form>
    </div>
  );
}
