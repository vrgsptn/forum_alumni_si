import { Suspense } from "react";
import { ThreadDetailClient } from "@/components/threads/thread-detail-client";

export default function ThreadDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-14 sm:px-8">
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="h-72 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF]" />
            <div className="h-40 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          </div>
        </div>
      }
    >
      <ThreadDetailClient />
    </Suspense>
  );
}
