"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { clearClientSession } from "@/lib/auth-session";
import type {
  AlumniUser,
  ForumNotification,
  NavSection,
} from "@/types/forum";
import {
  BellIcon,
  ChevronDownIcon,
  CloseIcon,
  LogOutIcon,
  SearchIcon,
} from "./forum-icons";

interface TopNavbarProps {
  user: AlumniUser;
  activeNav: NavSection;
  onSelectNav: (section: NavSection) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  notifications: ForumNotification[];
  onMarkAllRead: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: "beranda", label: "Beranda" },
  { id: "diskusi", label: "Diskusi" },
  { id: "direktori", label: "Direktori Alumni" },
  { id: "lowongan", label: "Lowongan" },
];

export function TopNavbar({
  user,
  activeNav,
  onSelectNav,
  searchQuery,
  onSearchChange,
  notifications,
  onMarkAllRead,
}: TopNavbarProps) {
  const router = useRouter();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  function handleLogout() {
    clearClientSession();
    setProfileOpen(false);
    router.replace("/login");
    router.refresh();
  }

  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((item) => item.unread).length;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (event.key === "/" && !isTyping) {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-[#EAEAEA] bg-[#FFFFFF]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        {/* Left: Brand & Nav Links */}
        <div className="flex items-center gap-7">
          <button
            type="button"
            onClick={() => onSelectNav("beranda")}
            className="inline-flex items-center gap-2.5 text-left text-[#111111] transition-opacity hover:opacity-80"
          >
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] p-0.5">
              <Image
                src="/images/logo-widyatama.png"
                alt="Logo Universitas Widyatama"
                width={36}
                height={36}
                className="h-full w-full object-contain"
                priority
              />
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-sm font-semibold tracking-tight text-[#111111]">
                Forum Alumni SI
              </span>
              <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Universitas Widyatama
              </span>
            </span>
          </button>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNav(item.id)}
                  className={`rounded-[6px] px-3 py-1.5 text-[13px] transition-colors ${
                    isActive
                      ? "bg-[#F7F6F3] font-medium text-[#111111]"
                      : "text-[#787774] hover:bg-[#F7F6F3]/60 hover:text-[#111111]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Search, Notifications, Profile */}
        <div className="flex items-center gap-2.5">
          {/* Compact Search Input with "/" keystroke badge */}
          <div className="relative hidden sm:block">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari utas atau alumni..."
              aria-label="Cari utas diskusi"
              className="w-48 rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3]/75 py-1.5 pl-8 pr-8 text-xs text-[#111111] placeholder:text-[#787774]/80 transition-all focus:w-64 focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#787774] hover:text-[#111111]"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[4px] border border-[#EAEAEA] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#787774]">
                /
              </kbd>
            )}
          </div>

          {/* Notifications Popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Notifikasi"
              aria-expanded={notifOpen}
              className="relative flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] text-[#2F3437] transition-colors hover:bg-[#F7F6F3]"
            >
              <BellIcon className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#9F2F2D]" />
              ) : null}
            </button>

            {notifOpen ? (
              <div className="absolute right-0 mt-2 w-80 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
                <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-2.5">
                  <span className="text-xs font-semibold text-[#111111]">
                    Notifikasi
                  </span>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="font-mono text-[11px] text-[#787774] hover:text-[#111111]"
                    >
                      Tandai dibaca
                    </button>
                  ) : (
                    <span className="font-mono text-[11px] text-[#787774]">
                      Semua terbaca
                    </span>
                  )}
                </div>

                <ul className="divide-y divide-[#EAEAEA]">
                  {notifications.map((notif) => (
                    <li key={notif.id} className="py-3 first:pt-2.5 last:pb-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-[#111111]">
                          {notif.title}
                        </p>
                        {notif.unread ? (
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F6C9F]" />
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#787774]">
                        {notif.detail}
                      </p>
                      <p className="mt-1.5 font-mono text-[10px] text-[#787774]">
                        {notif.timeLabel}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {/* Alumni Profile Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] py-1 pl-1.5 pr-2.5 text-left transition-colors hover:bg-[#F7F6F3]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-[4px] bg-[#111111] font-mono text-[10px] font-medium text-[#FFFFFF]">
                {user.initials}
              </span>
              <span className="hidden text-xs font-medium text-[#111111] lg:inline">
                {user.name}
              </span>
              <ChevronDownIcon className="h-3.5 w-3.5 text-[#787774]" />
            </button>

            {profileOpen ? (
              <div className="absolute right-0 mt-2 w-64 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
                <div className="border-b border-[#EAEAEA] pb-3">
                  <p className="text-sm font-semibold text-[#111111]">
                    {user.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#787774]">
                    {user.role}, {user.company}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="rounded-full bg-[#EDF3EC] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#346538]">
                      SI {user.cohort}
                    </span>
                    <span className="font-mono text-[11px] text-[#787774]">
                      NIM {user.nim}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectNav("direktori");
                      setProfileOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-xs text-[#2F3437] transition-colors hover:bg-[#F7F6F3] hover:text-[#111111]"
                  >
                    <span>Profil Alumni Saya</span>
                    <span className="font-mono text-[10px] text-[#787774]">
                      Terverifikasi
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                  >
                    <LogOutIcon className="h-3.5 w-3.5" />
                    <span>Keluar ke Halaman Masuk</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-[#EAEAEA] px-5 py-2 md:hidden">
        {NAV_ITEMS.map((item) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNav(item.id)}
              className={`shrink-0 rounded-[6px] px-2.5 py-1 text-xs transition-colors ${
                isActive
                  ? "bg-[#F7F6F3] font-medium text-[#111111]"
                  : "text-[#787774]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
