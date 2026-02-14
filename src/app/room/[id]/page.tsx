"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

const CALL_DURATION_SEC = 10 * 60; // 10 minutes
const PEER_PREFIX = "ach-rtc-";

type RoomStatus =
  | "initializing"
  | "waiting"
  | "connecting"
  | "connected"
  | "full"
  | "ended"
  | "error";

// ==============================
// Utility functions
// ==============================

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// ==============================
// Status display component
// ==============================

function StatusBadge({ status }: { status: RoomStatus }) {
  const config: Record<RoomStatus, { label: string; color: string }> = {
    initializing: { label: "準備中...", color: "bg-warning" },
    waiting: { label: "相手を待っています", color: "bg-accent" },
    connecting: { label: "接続中...", color: "bg-warning" },
    connected: { label: "通話中", color: "bg-success" },
    full: { label: "満室", color: "bg-danger" },
    ended: { label: "通話終了", color: "bg-muted" },
    error: { label: "エラー", color: "bg-danger" },
  };

  const { label, color } = config[status];

  return (
    <div className="flex items-center gap-2">
      <span
        className={`h-2.5 w-2.5 rounded-full ${color} ${
          status === "connected" ? "animate-pulse-glow" : ""
        } ${status === "waiting" ? "animate-pulse" : ""}`}
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

// ==============================
// Icons
// ==============================

function MicIcon({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-6 w-6"
      >
        <path d="M3.53 2.47a.75.75 0 00-1.06 1.06l18 18a.75.75 0 101.06-1.06l-18-18zM20.57 16.476c-.223.082-.448.161-.674.238L7.319 4.137A3.75 3.75 0 0112 2.25c2.071 0 3.75 1.679 3.75 3.75v4.5c0 .344-.046.677-.133.997l2.06 2.06A6.72 6.72 0 0018 10.5h.75a.75.75 0 01.75.75 8.22 8.22 0 01-.93 3.785 8.252 8.252 0 01-1.99 1.44zM12 17.25a6.75 6.75 0 01-6.75-6.75v-.75a.75.75 0 00-1.5 0v.75A8.25 8.25 0 0011.25 18.7v1.55h-3a.75.75 0 000 1.5h7.5a.75.75 0 000-1.5h-3V18.7c.333-.024.662-.065.987-.122L7.97 12.81A3.75 3.75 0 018.25 10.5v-4.5c0-.258.026-.51.076-.753L5.218 2.139A.75.75 0 014.28 3.2L12 10.92v.08a3.75 3.75 0 003.426 3.74L12 11.334V17.25z" />
      </svg>
    );
  }
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-6 w-6"
    >
      <path d="M8.25 4.5a3.75 3.75 0 117.5 0v8.25a3.75 3.75 0 11-7.5 0V4.5z" />
      <path d="M6 10.5a.75.75 0 01.75.75v1.5a5.25 5.25 0 1010.5 0v-1.5a.75.75 0 011.5 0v1.5a6.751 6.751 0 01-6 6.709v2.291h3a.75.75 0 010 1.5h-7.5a.75.75 0 010-1.5h3v-2.291a6.751 6.751 0 01-6-6.709v-1.5A.75.75 0 016 10.5z" />
    </svg>
  );
}

function PhoneOffIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-5 w-5"
    >
      <path
        fillRule="evenodd"
        d="M1.5 4.5a3 3 0 013-3h1.372c.86 0 1.61.586 1.819 1.42l1.105 4.423a1.875 1.875 0 01-.694 1.955l-1.293.97c-.135.101-.164.249-.126.352a11.285 11.285 0 006.697 6.697c.103.038.25.009.352-.126l.97-1.293a1.875 1.875 0 011.955-.694l4.423 1.105c.834.209 1.42.959 1.42 1.82V19.5a3 3 0 01-3 3h-2.25C8.552 22.5 1.5 15.448 1.5 6.75V4.5z"
        clipRule="evenodd"
      />
      <path d="M3.53 2.47a.75.75 0 00-1.06 1.06l18 18a.75.75 0 101.06-1.06l-18-18z" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4"
    >
      <path
        fillRule="evenodd"
        d="M7.502 6h7.128A3.375 3.375 0 0118 9.375v9.375a3 3 0 003-3V6.108c0-1.505-1.125-2.811-2.664-2.94a48.972 48.972 0 00-.673-.05A3 3 0 0015 1.5h-1.5a3 3 0 00-2.663 1.618c-.225.015-.45.032-.673.05C8.662 3.295 7.554 4.542 7.502 6zM13.5 3A1.5 1.5 0 0012 4.5h4.5A1.5 1.5 0 0015 3h-1.5z"
        clipRule="evenodd"
      />
      <path
        fillRule="evenodd"
        d="M3 9.375C3 8.339 3.84 7.5 4.875 7.5h9.75c1.036 0 1.875.84 1.875 1.875v11.25c0 1.035-.84 1.875-1.875 1.875h-9.75A1.875 1.875 0 013 20.625V9.375zM6 12a.75.75 0 01.75-.75h.008a.75.75 0 01.75.75v.008a.75.75 0 01-.75.75H6.75a.75.75 0 01-.75-.75V12zm2.25 0a.75.75 0 01.75-.75h3.75a.75.75 0 010 1.5H9a.75.75 0 01-.75-.75zM6 15a.75.75 0 01.75-.75h.008a.75.75 0 01.75.75v.008a.75.75 0 01-.75.75H6.75a.75.75 0 01-.75-.75V15zm2.25 0a.75.75 0 01.75-.75h3.75a.75.75 0 010 1.5H9a.75.75 0 01-.75-.75zM6 18a.75.75 0 01.75-.75h.008a.75.75 0 01.75.75v.008a.75.75 0 01-.75.75H6.75a.75.75 0 01-.75-.75V18zm2.25 0a.75.75 0 01.75-.75h3.75a.75.75 0 010 1.5H9a.75.75 0 01-.75-.75z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-5 w-5"
    >
      <path d="M11.47 3.84a.75.75 0 011.06 0l8.69 8.69a.75.75 0 101.06-1.06l-8.689-8.69a2.25 2.25 0 00-3.182 0l-8.69 8.69a.75.75 0 001.061 1.06l8.69-8.69z" />
      <path d="M12 5.432l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 01-.75-.75v-4.5a.75.75 0 00-.75-.75h-3a.75.75 0 00-.75.75V21a.75.75 0 01-.75.75H5.625a1.875 1.875 0 01-1.875-1.875v-6.198a2.29 2.29 0 00.091-.086L12 5.43z" />
    </svg>
  );
}

// ==============================
// Main Room Page
// ==============================

export default function RoomPage() {
  const params = useParams<{ id: string }>();
  const roomId = params.id;
  const router = useRouter();

  const [status, setStatus] = useState<RoomStatus>("initializing");
  const [isMuted, setIsMuted] = useState(false);
  const [entryTime] = useState(() => new Date());
  const [callStartTime, setCallStartTime] = useState<Date | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [remaining, setRemaining] = useState(CALL_DURATION_SEC);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);

  // Refs
  const peerRef = useRef<any>(null);
  const mediaCallRef = useRef<any>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasPartnerRef = useRef(false);
  const mountedRef = useRef(true);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      mediaCallRef.current?.close();
    } catch {}
    try {
      if (peerRef.current && !peerRef.current.destroyed) {
        peerRef.current.destroy();
      }
    } catch {}
  }, []);

  const startCallTimer = useCallback(() => {
    const start = new Date();
    setCallStartTime(start);

    timerRef.current = setInterval(() => {
      const diff = Math.floor((Date.now() - start.getTime()) / 1000);
      setElapsed(diff);
      const rem = CALL_DURATION_SEC - diff;
      setRemaining(Math.max(0, rem));

      if (rem <= 0) {
        setStatus("ended");
      }
    }, 1000);
  }, []);

  // End call when status becomes 'ended'
  useEffect(() => {
    if (status === "ended") {
      cleanup();
    }
  }, [status, cleanup]);

  // Main WebRTC initialization
  useEffect(() => {
    mountedRef.current = true;

    const init = async () => {
      // 1. Get microphone access
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
        if (!mountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
      } catch (err: any) {
        if (!mountedRef.current) return;
        if (
          err.name === "NotAllowedError" ||
          err.name === "PermissionDeniedError"
        ) {
          setErrorMsg("マイクへのアクセスを許可してください");
        } else {
          setErrorMsg("マイクが利用できません。設定を確認してください。");
        }
        setStatus("error");
        return;
      }

      // 2. Import PeerJS (client-side only)
      const { Peer } = await import("peerjs");
      if (!mountedRef.current) return;

      const hostId = `${PEER_PREFIX}${roomId}`;

      // 3. Try to become host
      const peer = new Peer(hostId, {
        debug: 0,
        config: {
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" },
            { urls: "stun:stun2.l.google.com:19302" },
          ],
        },
      });
      peerRef.current = peer;

      peer.on("open", () => {
        if (!mountedRef.current) return;
        // Successfully created as host
        setStatus("waiting");

        // Listen for data connections (for room availability check)
        peer.on("connection", (dataConn) => {
          dataConn.on("open", () => {
            if (hasPartnerRef.current) {
              dataConn.send({ type: "full" });
              setTimeout(() => {
                try {
                  dataConn.close();
                } catch {}
              }, 500);
            } else {
              dataConn.send({ type: "welcome" });
            }
          });
        });

        // Listen for media calls
        peer.on("call", (call) => {
          if (!mountedRef.current) return;
          if (hasPartnerRef.current) {
            // Room full - close the call
            try {
              call.close();
            } catch {}
            return;
          }

          hasPartnerRef.current = true;
          call.answer(localStreamRef.current!);
          mediaCallRef.current = call;

          call.on("stream", (remoteStream: MediaStream) => {
            if (!mountedRef.current) return;
            if (remoteAudioRef.current) {
              remoteAudioRef.current.srcObject = remoteStream;
              remoteAudioRef.current.play().catch(() => {});
            }
            setStatus("connected");
            startCallTimer();
          });

          call.on("close", () => {
            if (!mountedRef.current) return;
            hasPartnerRef.current = false;
            setStatus("ended");
          });

          call.on("error", () => {
            if (!mountedRef.current) return;
            hasPartnerRef.current = false;
          });
        });
      });

      peer.on("error", (err: any) => {
        if (!mountedRef.current) return;

        if (err.type === "unavailable-id") {
          // Host already exists → become guest
          peer.destroy();

          const guestPeer = new Peer(undefined as any, {
            debug: 0,
            config: {
              iceServers: [
                { urls: "stun:stun.l.google.com:19302" },
                { urls: "stun:stun1.l.google.com:19302" },
                { urls: "stun:stun2.l.google.com:19302" },
              ],
            },
          });
          peerRef.current = guestPeer;

          guestPeer.on("open", () => {
            if (!mountedRef.current) return;
            setStatus("connecting");

            // First check room availability via data connection
            const dataConn = guestPeer.connect(hostId, { reliable: true });

            const connectTimeout = setTimeout(() => {
              // Timeout - host might not be responding
              setStatus("error");
              setErrorMsg("接続がタイムアウトしました。再度お試しください。");
            }, 15000);

            dataConn.on("data", (data: any) => {
              clearTimeout(connectTimeout);
              if (!mountedRef.current) return;

              if (data.type === "full") {
                setStatus("full");
                return;
              }

              if (data.type === "welcome") {
                // Room is available, make the call
                const call = guestPeer.call(hostId, stream);
                if (!call) {
                  setStatus("error");
                  setErrorMsg("通話の開始に失敗しました");
                  return;
                }

                mediaCallRef.current = call;

                const callTimeout = setTimeout(() => {
                  setStatus("error");
                  setErrorMsg("通話接続がタイムアウトしました");
                }, 15000);

                call.on("stream", (remoteStream: MediaStream) => {
                  clearTimeout(callTimeout);
                  if (!mountedRef.current) return;
                  if (remoteAudioRef.current) {
                    remoteAudioRef.current.srcObject = remoteStream;
                    remoteAudioRef.current.play().catch(() => {});
                  }
                  setStatus("connected");
                  startCallTimer();
                });

                call.on("close", () => {
                  clearTimeout(callTimeout);
                  if (!mountedRef.current) return;
                  setStatus("ended");
                });

                call.on("error", () => {
                  clearTimeout(callTimeout);
                  if (!mountedRef.current) return;
                  setStatus("error");
                  setErrorMsg("通話中にエラーが発生しました");
                });
              }
            });

            dataConn.on("error", () => {
              clearTimeout(connectTimeout);
              if (!mountedRef.current) return;
              setStatus("error");
              setErrorMsg("ホストへの接続に失敗しました");
            });
          });

          guestPeer.on("error", () => {
            if (!mountedRef.current) return;
            setStatus("error");
            setErrorMsg("接続エラーが発生しました");
          });
        } else if (err.type === "peer-unavailable") {
          setStatus("error");
          setErrorMsg("ルームが見つかりません");
        } else {
          setStatus("error");
          setErrorMsg(`接続エラー: ${err.type}`);
        }
      });
    };

    init();

    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, [roomId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mute toggle
  const toggleMute = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setIsMuted(!track.enabled);
    }
  };

  // Leave room
  const leaveRoom = () => {
    setStatus("ended");
    cleanup();
  };

  // Copy room URL
  const copyRoomUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  // Determine if timer is in warning zone (< 60 seconds)
  const isTimerWarning = remaining <= 60 && status === "connected";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      {/* Hidden audio element for remote stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="w-full max-w-md animate-fade-in">
        {/* Room Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="font-mono">Room: {roomId}</span>
            <button
              onClick={copyRoomUrl}
              className="rounded-md p-1 transition-colors hover:bg-white/10"
              title="URLをコピー"
            >
              {copied ? (
                <span className="text-xs text-success">copied!</span>
              ) : (
                <CopyIcon />
              )}
            </button>
          </div>
          <StatusBadge status={status} />
        </div>

        {/* Main Card */}
        <div className="rounded-2xl border border-card-border bg-card p-6">
          {/* ---- INITIALIZING / CONNECTING ---- */}
          {(status === "initializing" || status === "connecting") && (
            <div className="flex flex-col items-center gap-4 py-12">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-card-border border-t-accent" />
              <p className="text-sm text-muted">
                {status === "initializing"
                  ? "マイクを準備しています..."
                  : "ホストに接続しています..."}
              </p>
            </div>
          )}

          {/* ---- WAITING ---- */}
          {status === "waiting" && (
            <div className="flex flex-col items-center gap-5 py-8">
              <div className="flex h-20 w-20 animate-pulse items-center justify-center rounded-full bg-accent/10">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-10 w-10 text-accent"
                >
                  <path d="M4.5 6.375a4.125 4.125 0 118.25 0 4.125 4.125 0 01-8.25 0zM14.25 8.625a3.375 3.375 0 116.75 0 3.375 3.375 0 01-6.75 0zM1.5 19.125a7.125 7.125 0 0114.25 0v.003l-.001.119a.75.75 0 01-.363.63 13.067 13.067 0 01-6.761 1.873c-2.472 0-4.786-.684-6.76-1.873a.75.75 0 01-.364-.63l-.001-.122zM17.25 19.128l-.001.144a2.25 2.25 0 01-.233.96 10.088 10.088 0 005.06-1.01.75.75 0 00.42-.643 4.875 4.875 0 00-6.957-4.611 8.586 8.586 0 011.71 5.157v.003z" />
                </svg>
              </div>
              <div className="text-center">
                <p className="mb-2 text-lg font-semibold">
                  相手を待っています...
                </p>
                <p className="text-sm text-muted">
                  このルームのURLを相手に共有してください
                </p>
              </div>
              <button
                onClick={copyRoomUrl}
                className="flex items-center gap-2 rounded-xl border border-card-border px-4 py-2.5 text-sm transition-colors hover:bg-white/5"
              >
                <CopyIcon />
                {copied ? "コピーしました！" : "ルームURLをコピー"}
              </button>
              <div className="mt-2 text-xs text-muted">
                入室時間: {formatTime(entryTime)}
              </div>
            </div>
          )}

          {/* ---- CONNECTED ---- */}
          {status === "connected" && (
            <div className="flex flex-col items-center gap-6 py-4">
              {/* Remaining time (big) */}
              <div className="text-center">
                <p className="mb-1 text-xs uppercase tracking-wider text-muted">
                  残り時間
                </p>
                <div
                  className={`font-mono text-5xl font-bold tracking-tight ${
                    isTimerWarning
                      ? "animate-countdown text-danger"
                      : "text-foreground"
                  }`}
                >
                  {formatTimer(remaining)}
                </div>
              </div>

              {/* Connected indicator */}
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-success/10 animate-pulse-glow">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-12 w-12 text-success"
                >
                  <path d="M8.25 4.5a3.75 3.75 0 117.5 0v8.25a3.75 3.75 0 11-7.5 0V4.5z" />
                  <path d="M6 10.5a.75.75 0 01.75.75v1.5a5.25 5.25 0 1010.5 0v-1.5a.75.75 0 011.5 0v1.5a6.751 6.751 0 01-6 6.709v2.291h3a.75.75 0 010 1.5h-7.5a.75.75 0 010-1.5h3v-2.291a6.751 6.751 0 01-6-6.709v-1.5A.75.75 0 016 10.5z" />
                </svg>
              </div>

              {/* Time info */}
              <div className="w-full space-y-2 rounded-xl bg-white/[0.02] p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">入室時間</span>
                  <span className="font-mono">{formatTime(entryTime)}</span>
                </div>
                {callStartTime && (
                  <div className="flex justify-between">
                    <span className="text-muted">通話開始</span>
                    <span className="font-mono">
                      {formatTime(callStartTime)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted">会話時間</span>
                  <span className="font-mono">{formatTimer(elapsed)}</span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-4">
                <button
                  onClick={toggleMute}
                  className={`flex h-14 w-14 items-center justify-center rounded-full transition-all active:scale-95 ${
                    isMuted
                      ? "bg-danger text-white"
                      : "bg-white/10 text-foreground hover:bg-white/15"
                  }`}
                  title={isMuted ? "ミュート解除" : "ミュート"}
                >
                  <MicIcon muted={isMuted} />
                </button>
                <button
                  onClick={leaveRoom}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/80 text-white transition-all hover:bg-danger active:scale-95"
                  title="退出"
                >
                  <PhoneOffIcon />
                </button>
              </div>

              {isMuted && (
                <p className="text-xs text-danger">ミュート中</p>
              )}
            </div>
          )}

          {/* ---- FULL ---- */}
          {status === "full" && (
            <div className="flex flex-col items-center gap-4 py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-danger/10">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-8 w-8 text-danger"
                >
                  <path
                    fillRule="evenodd"
                    d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zm-1.72 6.97a.75.75 0 10-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 101.06 1.06L12 13.06l1.72 1.72a.75.75 0 101.06-1.06L13.06 12l1.72-1.72a.75.75 0 10-1.06-1.06L12 10.94l-1.72-1.72z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="text-center">
                <p className="mb-1 text-lg font-semibold">ルームが満室です</p>
                <p className="text-sm text-muted">
                  このルームには既に2人が接続しています
                </p>
              </div>
              <button
                onClick={() => router.push("/")}
                className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <HomeIcon />
                新しいルームを作成
              </button>
            </div>
          )}

          {/* ---- ENDED ---- */}
          {status === "ended" && (
            <div className="flex flex-col items-center gap-4 py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted/10">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-8 w-8 text-muted"
                >
                  <path
                    fillRule="evenodd"
                    d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="text-center">
                <p className="mb-1 text-lg font-semibold">通話が終了しました</p>
                {elapsed > 0 && (
                  <p className="text-sm text-muted">
                    会話時間: {formatTimer(elapsed)}
                  </p>
                )}
              </div>
              <button
                onClick={() => router.push("/")}
                className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <HomeIcon />
                トップに戻る
              </button>
            </div>
          )}

          {/* ---- ERROR ---- */}
          {status === "error" && (
            <div className="flex flex-col items-center gap-4 py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-danger/10">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-8 w-8 text-danger"
                >
                  <path
                    fillRule="evenodd"
                    d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="text-center">
                <p className="mb-1 text-lg font-semibold">エラー</p>
                <p className="text-sm text-muted">{errorMsg}</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => window.location.reload()}
                  className="rounded-xl border border-card-border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-white/5"
                >
                  再試行
                </button>
                <button
                  onClick={() => router.push("/")}
                  className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
                >
                  <HomeIcon />
                  トップに戻る
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="mt-4 text-center text-xs text-muted">
          <p>P2P音声通話 &middot; 最大2名 &middot; 制限時間10分</p>
        </div>
      </div>
    </div>
  );
}
