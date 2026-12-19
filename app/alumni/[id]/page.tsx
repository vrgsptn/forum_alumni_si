import { Suspense } from "react";
import { PublicProfileClient } from "@/components/profile/public-profile-client";

export default function AlumniPublicProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-14 sm:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            <div className="h-72 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-52 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] lg:col-span-8" />
              <div className="h-52 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] lg:col-span-4" />
            </div>
          </div>
        </div>
      }
    >
      <PublicProfileClient />
    </Suspense>
  );
}
