"use client";

import { useState, type FormEvent } from "react";
import { CloseIcon, PlusIcon } from "@/components/home/forum-icons";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/formatters";
import type { UserSkill } from "@/types/forum";

const MAX_SKILLS = 40;

interface SkillsSectionProps {
  mode: "edit" | "view";
  skills: UserSkill[];
  onSkillsChange?: (next: UserSkill[]) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

interface AddSkillsResponse {
  added?: UserSkill[];
  skipped?: string[];
  items?: UserSkill[];
}

export function SkillsSection({
  mode,
  skills,
  onSkillsChange,
  isLoading = false,
  error = null,
  onRetry,
}: SkillsSectionProps) {
  const toast = useToast();
  const isEdit = mode === "edit";

  const [input, setInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isAtLimit = skills.length >= MAX_SKILLS;

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onSkillsChange) return;

    const names = input
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (names.length === 0) {
      setFormError("Masukkan minimal satu keahlian.");
      return;
    }

    if (isAtLimit) {
      setFormError(`Maksimal ${MAX_SKILLS} keahlian.`);
      return;
    }

    setAdding(true);
    setFormError(null);
    try {
      const res = await apiFetch<AddSkillsResponse>("/api/users/me/skills", {
        method: "POST",
        body: JSON.stringify({ names }),
      });

      const added = Array.isArray(res?.added) ? res.added : [];
      const skipped = Array.isArray(res?.skipped) ? res.skipped : [];
      if (Array.isArray(res?.items)) {
        onSkillsChange(res.items);
      } else if (added.length > 0) {
        onSkillsChange([...skills, ...added]);
      }

      setInput("");
      if (added.length > 0 && skipped.length > 0) {
        toast.success(
          `${added.length} keahlian ditambahkan`,
          `${skipped.length} dilewati karena sudah ada atau melebihi batas.`,
        );
      } else if (added.length > 0) {
        toast.success(
          "Keahlian ditambahkan",
          `${added.length} keahlian berhasil disimpan.`,
        );
      } else if (skipped.length > 0) {
        toast.info(
          "Tidak ada keahlian baru",
          `Semua item sudah terdaftar (${skipped.join(", ")}).`,
        );
      }
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menambahkan keahlian.");
      setFormError(message);
      toast.error("Gagal menambahkan keahlian", message);
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(skill: UserSkill) {
    if (!onSkillsChange) return;
    setDeletingId(skill.id);
    try {
      await apiFetch(`/api/users/me/skills/${skill.id}`, {
        method: "DELETE",
      });
      onSkillsChange(skills.filter((item) => item.id !== skill.id));
      setConfirmDeleteId(null);
      toast.success("Keahlian dihapus", `${skill.name} telah dihapus.`);
    } catch (err) {
      toast.error(
        "Gagal menghapus keahlian",
        getErrorMessage(err, "Tidak dapat menghapus keahlian saat ini."),
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      aria-label="Keahlian"
      className="bento-card rounded-[12px] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E5E0] pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
              Keahlian
            </h2>
            {isEdit ? (
              <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#6B6A66]">
                {skills.length} / {MAX_SKILLS}
              </span>
            ) : null}
          </div>
          {isEdit ? (
            <p className="mt-1 text-xs text-[#6B6A66]">
              Ketik satu atau beberapa keahlian dipisahkan tanda koma (contoh:{" "}
              <span className="font-mono text-[11px] text-[#2F3437]">
                SQL, Product Management, Figma
              </span>
              ) lalu tekan Enter.
            </p>
          ) : null}
        </div>
      </div>

      {isEdit && !isAtLimit ? (
        <form onSubmit={(e) => void handleAdd(e)} className="mt-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="skills-input" className="sr-only">
              Tambah keahlian
            </label>
            <input
              id="skills-input"
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Contoh: SQL, System Analysis, Figma, Power BI"
              className="h-9 flex-1 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
            />
            <button
              type="submit"
              disabled={adding}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>{adding ? "Menambah..." : "Tambah"}</span>
            </button>
          </div>
          {formError ? (
            <p role="alert" className="mt-2 text-xs text-[#9F2F2D]">
              {formError}
            </p>
          ) : null}
        </form>
      ) : null}

      {isEdit && isAtLimit ? (
        <p className="mt-4 rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-3 py-2 text-[11px] text-[#6B6A66]">
          Anda telah mencapai batas maksimal {MAX_SKILLS} keahlian.
        </p>
      ) : null}

      {isLoading ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-7 w-24 animate-pulse rounded-[6px] bg-[#F5F5F3]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-4 rounded-[8px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-4 py-3 text-xs text-[#9F2F2D]">
          <p>{error}</p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 font-medium underline underline-offset-4"
            >
              Coba Lagi
            </button>
          ) : null}
        </div>
      ) : skills.length === 0 ? (
        <div className="mt-4 rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#F9F9F8] px-5 py-6 text-center">
          <p className="text-xs font-medium text-[#111111]">
            Belum ada keahlian yang ditambahkan
          </p>
          <p className="mt-1 text-[11px] text-[#6B6A66]">
            {isEdit
              ? "Masukkan keahlian utama Anda pada kolom di atas."
              : "Pemilik profil belum mencantumkan daftar keahlian."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-2">
          {skills.map((skill) => {
            const isConfirming = isEdit && confirmDeleteId === skill.id;
            return (
              <li key={skill.id} className="max-w-full">
                {isConfirming ? (
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#9F2F2D]/30 bg-[#FDEBEC] px-2.5 py-1 text-xs text-[#9F2F2D]">
                    <span className="truncate font-medium">Hapus?</span>
                    <button
                      type="button"
                      disabled={deletingId === skill.id}
                      onClick={() => void handleDelete(skill)}
                      className="font-semibold underline underline-offset-2 disabled:opacity-50"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-[#6B6A66] hover:text-[#111111]"
                    >
                      Batal
                    </button>
                  </span>
                ) : (
                  <span className="inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-3 py-1.5 text-xs font-medium text-[#111111]">
                    <span className="min-w-0 break-words">{skill.name}</span>
                    {isEdit ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(skill.id)}
                        aria-label={`Hapus keahlian ${skill.name}`}
                        title={`Hapus ${skill.name}`}
                        className="ml-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-[#6B6A66] transition-colors hover:bg-[#EAEAEA] hover:text-[#9F2F2D]"
                      >
                        <CloseIcon className="h-3 w-3" />
                      </button>
                    ) : null}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
