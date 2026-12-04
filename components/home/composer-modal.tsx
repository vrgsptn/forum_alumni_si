"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CATEGORY_STYLES } from "@/data/forum-mock";
import type { DiscussionCategory } from "@/types/forum";
import { CloseIcon } from "./forum-icons";

interface ComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublish: (payload: {
    title: string;
    category: DiscussionCategory;
    excerpt: string;
  }) => void;
}

const CATEGORIES: DiscussionCategory[] = [
  "Karir & Loker",
  "Riset & Skripsi",
  "Reuni Angkatan",
  "Tech Talk",
];

export function ComposerModal({
  isOpen,
  onClose,
  onPublish,
}: ComposerModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DiscussionCategory>("Tech Talk");
  const [excerpt, setExcerpt] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim().length < 10) {
      setError("Judul utas minimal terdiri dari 10 karakter agar jelas.");
      return;
    }
    if (excerpt.trim().length < 20) {
      setError("Tuliskan ringkasan atau konteks diskusi minimal 20 karakter.");
      return;
    }

    onPublish({
      title: title.trim(),
      category,
      excerpt: excerpt.trim(),
    });

    setTitle("");
    setExcerpt("");
    setCategory("Tech Talk");
    setError(null);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="composer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-8 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#EAEAEA] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#787774]">
              Utas Baru
            </p>
            <h2
              id="composer-modal-title"
              className="mt-1 font-serif text-2xl font-normal tracking-[-0.02em] text-[#111111]"
            >
              Buat Utas Diskusi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela buat utas"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] transition-colors hover:bg-[#F7F6F3] hover:text-[#111111]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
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
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((item) => {
                const style = CATEGORY_STYLES[item];
                const selected = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-[0.05em] transition-all ${
                      selected
                        ? `${style.bg} ${style.text} ${style.activeBorder}`
                        : "border-[#EAEAEA] bg-[#FFFFFF] text-[#787774] hover:border-[#CFCFCF] hover:text-[#111111]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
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
              htmlFor="composer-excerpt"
              className="block text-xs font-medium text-[#111111]"
            >
              Isi / Konteks Diskusi
            </label>
            <textarea
              id="composer-excerpt"
              rows={4}
              value={excerpt}
              onChange={(e) => {
                setExcerpt(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Tuliskan latar belakang, pertanyaan spesifik, atau catatan studi kasus yang ingin dibahas bersama alumni..."
              className="w-full resize-none rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333] active:scale-[0.98]"
            >
              Terbitkan Utas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
