"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function generateRoomId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  for (let i = 0; i < 6; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

export default function Home() {
  const router = useRouter();
  const [joinId, setJoinId] = useState("");

  const createRoom = () => {
    const roomId = generateRoomId();
    router.push(`/room/${roomId}`);
  };

  const joinRoom = () => {
    const id = joinId.trim().toLowerCase();
    if (id) {
      router.push(`/room/${id}`);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md animate-fade-in">
        {/* Header */}
        <div className="mb-10 text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-accent/10 text-4xl">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-10 w-10 text-accent"
            >
              <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 001.5 12c0 .898.08 1.778.233 2.632.342 1.24 1.519 1.905 2.66 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06zM18.584 5.106a.75.75 0 011.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 01-1.06-1.06 8.25 8.25 0 000-11.668.75.75 0 010-1.06z" />
              <path d="M15.932 7.757a.75.75 0 011.061 0 6 6 0 010 8.486.75.75 0 01-1.06-1.061 4.5 4.5 0 000-6.364.75.75 0 010-1.06z" />
            </svg>
          </div>
          <h1 className="mb-2 text-3xl font-bold tracking-tight">ACH-RTC</h1>
          <p className="text-muted text-base">
            2人だけの音声通話ルーム
          </p>
          <p className="text-muted mt-1 text-sm">
            制限時間10分 &middot; 音声のみ &middot; ミュート対応
          </p>
        </div>

        {/* Create Room */}
        <div className="rounded-2xl border border-card-border bg-card p-6">
          <button
            onClick={createRoom}
            className="w-full rounded-xl bg-accent px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.98]"
          >
            ルームを作成する
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-card-border" />
            <span className="text-muted text-xs">または</span>
            <div className="h-px flex-1 bg-card-border" />
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && joinRoom()}
              placeholder="ルームIDを入力"
              maxLength={10}
              className="flex-1 rounded-xl border border-card-border bg-transparent px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent"
            />
            <button
              onClick={joinRoom}
              disabled={!joinId.trim()}
              className="rounded-xl border border-card-border px-5 py-3 text-sm font-medium transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
            >
              参加
            </button>
          </div>
        </div>

        {/* Info */}
        <div className="mt-6 space-y-2 text-center text-xs text-muted">
          <p>最初にアクセスした2人だけが通話できます</p>
          <p>通話データはサーバーを経由せず、P2Pで直接接続されます</p>
        </div>
      </div>
    </div>
  );
}
