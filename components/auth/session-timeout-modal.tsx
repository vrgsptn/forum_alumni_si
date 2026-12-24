"use client";

interface SessionTimeoutModalProps {
  open: boolean;
  remainingSeconds: number;
  idleMinutes: number;
  isExtending: boolean;
  onExtend: () => void;
  onLogoutNow: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function SessionTimeoutModal({
  open,
  remainingSeconds,
  idleMinutes,
  isExtending,
  onExtend,
  onLogoutNow,
}: SessionTimeoutModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 backdrop-blur-[2px] dark:bg-black/65"
    >
      <div className="w-full max-w-md rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-6 text-[#111111] shadow-[0_8px_24px_rgba(17,17,17,0.12)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E5E0] pb-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#92400E] dark:text-[#FCD34D]">
              Peringatan Sesi
            </p>
            <h2
              id="session-timeout-title"
              className="mt-1 font-sans text-[19px] font-semibold tracking-[-0.02em] text-[#111111]"
            >
              Sesi Anda akan segera berakhir
            </h2>
          </div>
          <span className="shrink-0 rounded-[6px] border border-[#B45309]/25 bg-[#FEF3C7]/80 px-2.5 py-1 font-mono text-sm font-semibold tabular-nums text-[#92400E] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/15 dark:text-[#FCD34D]">
            {formatCountdown(remainingSeconds)}
          </span>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[#2F3437]">
          Demi keamanan akun, sesi akan keluar otomatis setelah{" "}
          <span className="font-semibold text-[#111111]">
            {idleMinutes} menit
          </span>{" "}
          tanpa aktivitas. Pilih{" "}
          <span className="font-semibold text-[#111111]">Tetap Masuk</span>{" "}
          untuk memperpanjang sesi Anda.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isExtending}
            onClick={onLogoutNow}
            className="inline-flex h-9 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3] disabled:opacity-60"
          >
            Keluar Sekarang
          </button>
          <button
            type="button"
            disabled={isExtending}
            onClick={onExtend}
            className="inline-flex h-9 items-center rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-60"
          >
            {isExtending ? "Memperpanjang..." : "Tetap Masuk"}
          </button>
        </div>
      </div>
    </div>
  );
}
