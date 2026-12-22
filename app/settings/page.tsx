import { Suspense } from "react";
import { SettingsClient } from "@/components/settings/settings-client";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-10 sm:px-8">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] lg:col-span-3" />
            <div className="h-96 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] lg:col-span-9" />
          </div>
        </div>
      }
    >
      <SettingsClient />
    </Suspense>
  );
}
