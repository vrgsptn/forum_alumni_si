import { Suspense } from "react";
import { HomepageClient } from "@/components/home/homepage-client";

function HomepageFallback() {
  return (
    <div className="min-h-screen bg-[#FBFBFA] px-5 py-14 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="h-64 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF]" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="h-44 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
            <div className="h-44 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          </div>
          <div className="space-y-6 lg:col-span-4">
            <div className="h-64 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
            <div className="h-48 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomepageFallback />}>
      <HomepageClient />
    </Suspense>
  );
}
