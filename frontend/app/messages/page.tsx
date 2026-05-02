"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { io, Socket } from "socket.io-client";
import { useAccount } from "wagmi";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { assertWalletSession, isSignedInAs, signOut } from "@/lib/siwe";

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function MessagesPage() {
  const { address } = useAccount();
  const router = useRouter();
  const [conversations, setConversations] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [myAddress, setMyAddress] = useState<string | null>(null);

  useEffect(() => {
    setConversations([]);
    setActive(null);
    setMessages([]);
    setMyAddress(null);

    if (!isSignedInAs(address)) {
      router.replace("/auth");
      return;
    }

    api.get("/messaging/conversations").then(setConversations).catch(() => {});
    api.get("/users/me").then((u) => {
      if (!assertWalletSession(u, address)) {
        signOut();
        router.replace("/auth");
        return;
      }
      setMyAddress(u?.walletAddress);
    }).catch(() => {});

    const token = localStorage.getItem("access_token");
    const ws = io(process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:4000", {
      auth: { token },
    });
    socketRef.current = ws;
    ws.on("newMessage", (msg) => setMessages((prev) => [...prev, msg]));
    return () => { ws.disconnect(); };
  }, [address, router]);

  useEffect(() => {
    if (!active) return;
    api.get(`/messaging/conversations/${active.id}/messages`).then((msgs) =>
      setMessages(msgs.reverse?.() ?? msgs)
    );
    socketRef.current?.emit("joinConversation", active.id);
  }, [active]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function sendMessage() {
    if (!text.trim() || !active) return;
    socketRef.current?.emit("sendMessage", { conversationId: active.id, body: text });
    setText("");
  }

  function getConvName(conv: any) {
    return conv.participants
      .map((p: any) => p.user.displayName ?? p.user.walletAddress?.slice(0, 8) + "…")
      .join(", ");
  }

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden">
      {/* ── Sidebar ── */}
      <aside className="w-72 flex flex-col border-r border-[#1c2333] bg-[#0a0d14] shrink-0">
        <div className="px-4 py-4 border-b border-[#1c2333]">
          <h2 className="font-display text-lg font-semibold text-[#e2e8f0]">Messages</h2>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-[#475569] text-sm">No conversations yet</p>
            </div>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => setActive(c)}
                className={`w-full text-left px-4 py-3.5 border-b border-[#1c2333] transition-colors duration-150 ${
                  active?.id === c.id
                    ? "bg-amber-500/10 border-l-2 border-l-amber-500"
                    : "hover:bg-[#141926]"
                }`}
              >
                <p className="font-medium text-sm text-[#e2e8f0] truncate">{getConvName(c)}</p>
                {c.messages?.[0] && (
                  <p className="text-xs text-[#475569] truncate mt-0.5">{c.messages[0].body}</p>
                )}
              </button>
            ))
          )}
        </div>
      </aside>

      {/* ── Chat panel ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {active ? (
          <>
            {/* Chat header */}
            <div className="px-5 py-4 border-b border-[#1c2333] bg-[#0a0d14] shrink-0 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium text-[#e2e8f0] truncate">{getConvName(active)}</p>
                {active.job?.title && (
                  <p className="text-xs text-[#475569] truncate mt-0.5">{active.job.title}</p>
                )}
              </div>
              {active.job?.escrowAddress && (
                <Link
                  href={`/contracts/${active.job.escrowAddress}`}
                  className="btn-outline text-sm px-3 py-1.5 shrink-0"
                >
                  Contract
                </Link>
              )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {messages.map((m) => {
                const isMine =
                  m.sender?.walletAddress?.toLowerCase() === myAddress?.toLowerCase();
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                  >
                    {!isMine && (
                      <p className="text-xs text-[#475569] mb-1 ml-1">
                        {m.sender?.displayName ?? m.sender?.walletAddress?.slice(0, 8) + "…"}
                      </p>
                    )}
                    <div
                      className={`max-w-xs md:max-w-sm px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        isMine
                          ? "bg-amber-500/90 text-black rounded-br-sm"
                          : "bg-[#141926] border border-[#1c2333] text-[#e2e8f0] rounded-bl-sm"
                      }`}
                    >
                      {m.body}
                    </div>
                    {m.createdAt && (
                      <p className="text-xs text-[#475569] mt-1 mx-1">{formatTime(m.createdAt)}</p>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="px-5 py-4 border-t border-[#1c2333] bg-[#0a0d14] shrink-0">
              <div className="flex gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                  placeholder="Type a message…"
                  className="input flex-1"
                />
                <button
                  onClick={sendMessage}
                  disabled={!text.trim()}
                  className="btn-primary shrink-0 disabled:opacity-40"
                >
                  Send
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center flex-col gap-4 text-center px-6">
            <p className="text-4xl">💬</p>
            <p className="text-[#94a3b8]">Select a conversation to start messaging</p>
          </div>
        )}
      </div>
    </div>
  );
}
