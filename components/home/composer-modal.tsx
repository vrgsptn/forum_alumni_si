"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/formatters";
import type { Category, Thread } from "@/types/forum";
import { CloseIcon } from "./forum-icons";

interface ComposerModalProps {
  isOpen: boolean;
  categories: Category[];
  onClose: () => void;
  onCreated: (thread: Thread) => void;
}

export function ComposerModal({
  isOpen,
  categories,
  onClose,
  onCreated,
}: ComposerModalProps) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeCategoryId =
    selectedCategoryId &&
    categories.some((category) => category.id === selectedCategoryId)
      ? selectedCategoryId
      : (categories[0]?.id ?? "");

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeCategoryId) {
      setError("Kategori diskusi belum tersedia. Muat ulang halaman terlebih dahulu.");
      return;
    }
    if (title.trim().length < 10) {
      setError("Judul utas minimal terdiri dari 10 karakter agar jelas.");
      return;
    }
    if (body.trim().length < 20) {
      setError("Tuliskan isi atau konteks diskusi minimal 20 karakter.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await apiFetch<{ thread: Thread } | Thread>(
        "/api/threads",
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            categoryId: activeCategoryId,
            body: body.trim(),
          }),
        },
      );

      const createdThread =
        response && typeof response === "object" && "thread" in response
          ? response.thread
          : (response as Thread);

      onCreated(createdThread);
      if (createdThread.moderationStatus === "PENDING") {
        toast.info(
          "Utas dikirim untuk moderasi",
          "Utas Anda menunggu persetujuan admin sebelum tayang di beranda.",
        );
      } else {
        toast.success(
          "Utas diterbitkan",
          "Diskusi Anda berhasil dipublikasikan ke forum.",
        );
      }
      setTitle("");
      setBody("");
      setSelectedCategoryId("");
      onClose();
    } catch (err) {
      const message = getErrorMessage(
        err,
        "Gagal menerbitkan utas diskusi. Silakan coba lagi.",
      );
      setError(message);
      toast.error("Gagal menerbitkan utas", message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="composer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)] sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E5E0] pb-4">
          <div>
            <h2
              id="composer-modal-title"
              className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]"
            >
              Buat Utas Diskusi
            </h2>
            <p className="mt-1 text-xs text-[#6B6A66]">
              Bagikan pertanyaan teknis, studi kasus, atau diskusi lintas angkatan.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup jendela buat utas"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E6E5E0] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111] disabled:opacity-50"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-5">
          {error ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
            >
              {error}
            </div>
          ) : null}

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#111111]">
              Kategori Diskusi
            </label>
            {categories.length === 0 ? (
              <p className="text-xs text-[#6B6A66]">Memuat daftar kategori...</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((item) => {
                  const selected = activeCategoryId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(item.id)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                          : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58] hover:border-[#D4D3CE] hover:text-[#111111]"
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: selected
                            ? "#FFFFFF"
                            : item.pastelText || "#6B6A66",
                        }}
                      />
                      <span>{item.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="composer-title"
              className="block text-xs font-medium text-[#111111]"
            >
              Judul Utas
            </label>
            <input
              id="composer-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: Pengalaman implementasi katalog data di tim analitik skala menengah"
              className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="composer-body"
              className="block text-xs font-medium text-[#111111]"
            >
              Isi / Konteks Diskusi
            </label>
            <textarea
              id="composer-body"
              rows={5}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Tuliskan latar belakang, pertanyaan spesifik, atau catatan studi kasus yang ingin dibahas bersama alumni..."
              className="w-full resize-y rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || categories.length === 0}
              className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333] active:scale-[0.98] disabled:opacity-60"
            >
              {isSubmitting ? "Menerbitkan..." : "Terbitkan Utas"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
