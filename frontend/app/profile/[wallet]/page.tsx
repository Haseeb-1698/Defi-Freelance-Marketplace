"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-amber-400">
      {"★".repeat(Math.round(rating))}
      <span className="text-[#2d3a55]">{"★".repeat(5 - Math.round(rating))}</span>
    </span>
  );
}

export default function ProfilePage() {
  const { wallet } = useParams<{ wallet: string }>();
  const [user, setUser] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/users/${wallet}`),
      api.get(`/reviews/user/${wallet}`).catch(() => []),
    ]).then(([u, r]) => {
      setUser(u);
      setReviews(r);
    }).finally(() => setLoading(false));
  }, [wallet]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-10 space-y-4">
        <div className="card p-6 flex gap-4">
          <div className="skeleton w-16 h-16 rounded-full shrink-0" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="skeleton h-5 w-1/3" />
            <div className="skeleton h-3 w-1/2" />
            <div className="skeleton h-3 w-2/3" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center">
        <p className="text-4xl mb-4">👤</p>
        <p className="text-[#94a3b8]">User not found.</p>
      </div>
    );
  }

  const avgRating = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : null;

  const initial = (user.displayName ?? user.walletAddress)[0].toUpperCase();

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      {/* Profile card */}
      <div className="card p-6 mb-6">
        <div className="flex items-start gap-5">
          {/* Avatar */}
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20
                          flex items-center justify-center font-display text-2xl font-bold text-amber-400 shrink-0">
            {initial}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-4 mb-1">
              <h1 className="font-display text-2xl font-bold text-[#e2e8f0]">
                {user.displayName ?? "Anonymous"}
              </h1>
              {avgRating !== null && (
                <div className="text-right shrink-0">
                  <p className="font-display text-2xl font-bold text-amber-400">
                    {avgRating.toFixed(1)}
                  </p>
                  <Stars rating={avgRating} />
                </div>
              )}
            </div>

            <p className="font-mono text-xs text-[#475569] mb-2 truncate">{user.walletAddress}</p>

            <div className="flex items-center gap-2">
              <span className="badge badge-gray uppercase text-xs">{user.role}</span>
              {user.location && (
                <span className="text-xs text-[#475569]">📍 {user.location}</span>
              )}
            </div>
          </div>
        </div>

        {/* Bio */}
        {user.bio && (
          <p className="text-[#94a3b8] text-sm leading-relaxed mt-5 pt-5 border-t border-[#1c2333]">
            {user.bio}
          </p>
        )}

        {/* Skills */}
        {user.skills?.length > 0 && (
          <div className="mt-4 flex gap-2 flex-wrap">
            {user.skills.map((s: string) => (
              <span key={s} className="badge badge-gray">{s}</span>
            ))}
          </div>
        )}
      </div>

      {/* Reviews */}
      {reviews.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Reviews</h2>
            <span className="text-[#475569] text-sm">{reviews.length} review{reviews.length !== 1 ? "s" : ""}</span>
          </div>

          <div className="space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className="card p-5">
                <div className="flex items-start justify-between gap-4 mb-2">
                  <div>
                    <p className="font-medium text-[#e2e8f0] text-sm">
                      {r.from?.displayName ?? r.from?.walletAddress?.slice(0, 10) + "…"}
                    </p>
                    {r.createdAt && (
                      <p className="text-xs text-[#475569] mt-0.5">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <Stars rating={r.rating} />
                    <p className="text-xs text-[#475569] mt-0.5">{r.rating}/5</p>
                  </div>
                </div>
                {r.text && (
                  <p className="text-[#94a3b8] text-sm leading-relaxed">{r.text}</p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {reviews.length === 0 && (
        <div className="card p-8 text-center">
          <p className="text-3xl mb-3">⭐</p>
          <p className="text-[#475569] text-sm">No reviews yet.</p>
        </div>
      )}
    </div>
  );
}
