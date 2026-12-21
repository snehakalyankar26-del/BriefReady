"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { ClientApprovalView } from "@/components/ClientApprovalView";

function ApprovePageInner() {
  const params = useParams<{ id: string }>();
  const approvalId = typeof params.id === "string" ? params.id : "";

  return <ClientApprovalView approvalId={approvalId} />;
}

export default function ApprovePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f7f5f0] p-6 text-sm text-stone-600">
          Loading client approval page...
        </div>
      }
    >
      <ApprovePageInner />
    </Suspense>
  );
}
