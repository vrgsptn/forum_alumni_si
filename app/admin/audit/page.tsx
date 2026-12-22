"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import {
  ADMIN_CONTROL_CLASS,
  AdminEmptyState,
  AdminErrorState,
  AdminIconButton,
  AdminPageHeader,
  AdminPagination,
  AdminPermissionDenied,
  AdminSelect,
  AdminTableSkeleton,
  EyeIcon,
} from "@/components/admin/admin-ui";
import { RefreshIcon, SearchIcon } from "@/components/home/forum-icons";
import { apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateTimeId,
  getErrorMessage,
  getRoleMeta,
} from "@/lib/formatters";
import type { AuditLogItem, PaginationMeta } from "@/types/forum";

const TARGET_TYPE_OPTIONS = [
  { value: "", label: "Semua Target" },
  { value: "USER", label: "USER" },
  { value: "CHANGE_REQUEST", label: "CHANGE_REQUEST" },
  { value: "THREAD", label: "THREAD" },
  { value: "JOB", label: "JOB" },
  { value: "EVENT", label: "EVENT" },
  { value: "ANNOUNCEMENT", label: "ANNOUNCEMENT" },
  { value: "COMMENT", label: "COMMENT" },
  { value: "REPORT", label: "REPORT" },
  { value: "REGISTRY", label: "REGISTRY" },
];

export default function AdminAuditPage() {
  const { hasPermission, isLoading: authLoading } = useAuth();
  const canReadAudit = hasPermission("audit.read");

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [debouncedAction, setDebouncedAction] = useState("");
  const [targetTypeFilter, setTargetTypeFilter] = useState("");
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setDebouncedAction(actionFilter.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput, actionFilter]);

  useEffect(() => {
    if (authLoading || !canReadAudit) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (debouncedAction) params.set("action", debouncedAction);
    if (targetTypeFilter) params.set("targetType", targetTypeFilter);
    params.set("page", String(page));
    params.set("limit", "25");

    apiFetchEnvelope<{ items: AuditLogItem[]; meta?: PaginationMeta }>(
      `/api/admin/audit-logs?${params.toString()}`,
    )
      .then((env) => {
        if (cancelled) return;
        setLogs(env.data?.items ?? []);
        setMeta(env.meta ?? env.data?.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat audit log administrator."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    canReadAudit,
    debouncedSearch,
    debouncedAction,
    targetTypeFilter,
    page,
    reloadTick,
  ]);

  const reloadList = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  const hasActiveFilters = Boolean(
    searchInput.trim() || actionFilter.trim() || targetTypeFilter,
  );

  const handleResetFilters = useCallback(() => {
    if (debouncedSearch || debouncedAction || targetTypeFilter) {
      setIsLoading(true);
    }
    setSearchInput("");
    setDebouncedSearch("");
    setActionFilter("");
    setDebouncedAction("");
    setTargetTypeFilter("");
    setPage(1);
  }, [debouncedSearch, debouncedAction, targetTypeFilter]);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  if (!authLoading && !canReadAudit) {
    return (
      <AdminPermissionDenied
        title="Akses Audit Log Terbatas"
        message="Audit log aktivitas administrator hanya dapat dibuka oleh peran dengan izin audit.read (Super Admin & Admin Viewer)."
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        title="Audit Log Aktivitas Admin"
        description="Telusuri setiap perubahan status pendaftaran, pembaruan data user, moderasi konten, dan aksi administratif lengkap dengan aktor dan metadata."
        actions={
          <AdminIconButton
            size="md"
            icon={<RefreshIcon className="h-4 w-4" />}
            label="Segarkan audit log"
            onClick={reloadList}
          />
        }
      />

      {/* Filter Bar */}
      <section className="grid grid-cols-1 gap-2.5 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari ringkasan, email aktor, aksi..."
            className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
          />
        </div>

        <input
          type="text"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder="Filter kode aksi (mis. USER_UPDATED)"
          className={`${ADMIN_CONTROL_CLASS} w-full font-mono text-[11px] lg:col-span-3`}
        />

        <AdminSelect
          aria-label="Filter tipe target"
          value={targetTypeFilter}
          onChange={(e) => {
            setIsLoading(true);
            setTargetTypeFilter(e.target.value);
            setPage(1);
          }}
          className="lg:col-span-3"
        >
          {TARGET_TYPE_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </AdminSelect>

        <button
          type="button"
          disabled={!hasActiveFilters}
          onClick={handleResetFilters}
          className="h-9 w-full whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3] disabled:cursor-not-allowed disabled:opacity-40 lg:col-span-2"
        >
          Reset Filter
        </button>
      </section>

      {isLoading ? (
        <AdminTableSkeleton rows={8} />
      ) : error ? (
        <AdminErrorState message={error} onRetry={reloadList} />
      ) : logs.length === 0 ? (
        <AdminEmptyState
          title="Tidak ada entri audit log"
          description="Sesuaikan kata kunci pencarian atau filter kode aksi."
        />
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                  <th className="px-4 py-3 font-semibold">Waktu</th>
                  <th className="px-4 py-3 font-semibold">Aktor</th>
                  <th className="px-4 py-3 font-semibold">Aksi &amp; Target</th>
                  <th className="px-4 py-3 font-semibold">Ringkasan</th>
                  <th className="px-4 py-3 text-right font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFED]">
                {logs.map((log) => {
                  const roleMeta = getRoleMeta(log.actorRole);
                  const isExpanded = Boolean(expandedIds[log.id]);
                  const hasMetadata = Boolean(
                    log.metadata && Object.keys(log.metadata).length > 0,
                  );
                  return (
                    <Fragment key={log.id}>
                      <tr className="transition-colors hover:bg-[#F9F9F8]">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#787774]">
                          {formatDateTimeId(log.createdAt)}
                        </td>
                        <td className="max-w-[220px] px-4 py-3">
                          <p className="min-w-0 break-all font-mono text-[11px] text-[#111111]">
                            {log.actorEmail || log.actor?.email || "Sistem"}
                          </p>
                          {log.actorRole ? (
                            <span
                              className={`mt-1 inline-flex items-center whitespace-nowrap rounded-[5px] px-2 py-0.5 text-[10px] font-medium ${roleMeta.badgeClass}`}
                            >
                              {roleMeta.shortLabel}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center whitespace-nowrap rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] font-medium text-[#111111]">
                            {log.action}
                          </span>
                          <p className="mt-1 font-mono text-[10px] text-[#787774]">
                            {log.targetType}
                            {log.targetId ? ` · ${log.targetId.slice(0, 8)}` : ""}
                          </p>
                        </td>
                        <td className="max-w-md px-4 py-3 text-[#2F3437]">
                          <span className="block min-w-0 break-words [overflow-wrap:anywhere]">
                            {log.summary}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {hasMetadata || log.ipAddress ? (
                            <AdminIconButton
                              icon={<EyeIcon className="h-3.5 w-3.5" />}
                              label={
                                isExpanded
                                  ? "Sembunyikan Metadata JSON"
                                  : "Lihat Metadata JSON"
                              }
                              aria-expanded={isExpanded}
                              onClick={() => toggleExpand(log.id)}
                            />
                          ) : (
                            <span className="font-mono text-[10px] text-[#CFCFCF]">
                              —
                            </span>
                          )}
                        </td>
                      </tr>

                      {isExpanded ? (
                        <tr className="bg-[#FBFBFA]">
                          <td colSpan={5} className="px-4 py-3">
                            <div className="rounded-[8px] border border-[#EAEAEA] bg-[#FFFFFF] p-3 font-mono text-[11px] text-[#2F3437]">
                              {log.ipAddress ? (
                                <p className="mb-1.5 text-[#787774]">
                                  IP Address: {log.ipAddress}
                                  {log.targetId
                                    ? ` · Target ID: ${log.targetId}`
                                    : ""}
                                </p>
                              ) : null}
                              {hasMetadata ? (
                                <pre className="overflow-x-auto whitespace-pre-wrap break-all [overflow-wrap:anywhere] text-[11px] text-[#111111]">
                                  {JSON.stringify(log.metadata, null, 2)}
                                </pre>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <AdminPagination
            meta={meta}
            onPageChange={(next) => {
              setIsLoading(true);
              setPage(next);
            }}
            itemLabel="log"
          />
        </div>
      )}
    </div>
  );
}
