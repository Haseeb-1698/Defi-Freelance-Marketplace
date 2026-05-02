"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { api } from "@/lib/api";
import { assertWalletSession, isSignedInAs, signOut } from "@/lib/siwe";

const SKILLS_PLACEHOLDER = "Solidity, React, TypeScript, wagmi";
const DEFAULT_FORM = {
  displayName: "",
  bio: "",
  email: "",
  role: "FREELANCER",
  skills: "Solidity, React, TypeScript",
};

export default function SettingsPage() {
  const router = useRouter();
  const { address } = useAccount();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(DEFAULT_FORM);

  useEffect(() => {
    setLoading(true);
    setForm(DEFAULT_FORM);

    if (!isSignedInAs(address)) {
      router.replace("/auth");
      setLoading(false);
      return;
    }
    api
      .get("/users/me")
      .then((u) => {
        if (!assertWalletSession(u, address)) {
          signOut();
          router.replace("/auth");
          return;
        }
        setForm({
          displayName: u.displayName ?? (address ? `Freelancer ${address.slice(0, 6).toLowerCase()}` : ""),
          bio: u.bio ?? "New freelancer on FreelanceChain.",
          email: u.email ?? "",
          role: u.role ?? "FREELANCER",
          skills: (u.skills?.length ? u.skills : ["Solidity", "React", "TypeScript"]).join(", "),
        });
      })
      .catch(() => {
        signOut();
        router.replace("/auth");
      })
      .finally(() => setLoading(false));
  }, [address, router]);

  function set(key: string, val: string) {
    setForm((f) => ({ ...f, [key]: val }));
    setSuccess(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess(false);
    try {
      await api.patch("/users/me", {
        displayName: form.displayName,
        bio: form.bio || undefined,
        email: form.email || undefined,
        role: form.role,
        skills:
          form.role === "FREELANCER"
            ? form.skills.split(",").map((s) => s.trim()).filter(Boolean)
            : [],
      });
      setSuccess(true);
    } catch (e: any) {
      setError(e.message ?? "Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  function goToDashboard() {
    router.push(form.role === "CLIENT" ? "/dashboard/client" : "/dashboard/freelancer");
  }

  if (loading) {
    return (
      <div className="min-h-[88vh] flex items-center justify-center">
        <span className="w-6 h-6 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-[#e2e8f0] mb-1">Profile Settings</h1>
        <p className="text-[#94a3b8] text-sm">
          {form.displayName
            ? "Update your public profile at any time."
            : "Set up your profile to get started."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Display name */}
        <div>
          <label className="label">Display Name</label>
          <input
            type="text"
            placeholder="Your name or pseudonym"
            value={form.displayName}
            onChange={(e) => set("displayName", e.target.value)}
            required
            className="input"
          />
        </div>

        {/* Role */}
        <div>
          <label className="label">I am a…</label>
          <select
            value={form.role}
            onChange={(e) => set("role", e.target.value)}
            className="input appearance-none bg-[#141926]"
          >
            <option value="CLIENT">Client — I want to hire freelancers</option>
            <option value="FREELANCER">Freelancer — I want to find work</option>
          </select>
          <p className="text-xs text-[#475569] mt-1.5">
            You can switch roles at any time.
          </p>
        </div>

        {/* Skills — only for freelancers */}
        {form.role === "FREELANCER" && (
          <div>
            <label className="label">Skills</label>
            <input
              type="text"
              placeholder={SKILLS_PLACEHOLDER}
              value={form.skills}
              onChange={(e) => set("skills", e.target.value)}
              className="input"
            />
            <p className="text-xs text-[#475569] mt-1.5">
              Comma-separated. These appear on your public profile and in search.
            </p>
          </div>
        )}

        {/* Bio */}
        <div>
          <label className="label">Bio</label>
          <textarea
            rows={4}
            placeholder="A short description of your background, expertise, or what you're looking for…"
            value={form.bio}
            onChange={(e) => set("bio", e.target.value)}
            className="input resize-none"
          />
        </div>

        {/* Email */}
        <div>
          <label className="label">Email <span className="text-[#475569] font-normal">(optional)</span></label>
          <input
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            className="input"
          />
          <p className="text-xs text-[#475569] mt-1.5">
            Not shown publicly. Used for optional notifications.
          </p>
        </div>

        {/* Feedback */}
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3">
            <p className="text-rose-400 text-sm">{error}</p>
          </div>
        )}
        {success && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-4 py-3">
            <p className="text-emerald-400 text-sm">Profile saved successfully.</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <button type="submit" disabled={saving} className="btn-primary flex-1 py-3">
            {saving ? (
              <span className="flex items-center gap-2 justify-center">
                <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                Saving…
              </span>
            ) : (
              "Save changes"
            )}
          </button>
          <button
            type="button"
            onClick={goToDashboard}
            className="px-5 py-3 rounded-lg border border-[#1c2333] text-[#94a3b8] hover:text-[#e2e8f0] hover:border-[#2d3748] transition-colors text-sm font-medium"
          >
            Go to dashboard
          </button>
        </div>
      </form>
    </div>
  );
}
