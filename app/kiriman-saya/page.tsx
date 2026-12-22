import { Suspense } from "react";
import { MySubmissionsClient } from "@/components/submissions/my-submissions-client";

export default function KirimanSayaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-10 sm:px-8">
          <div className="mx-auto max-w-5xl space-y-4">
            <div className="h-24 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            <div className="h-32 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            <div className="h-32 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]" />
          </div>
        </div>
      }
    >
      <MySubmissionsClient />
    </Suspense>
  );
}
