import { NextRequest, NextResponse } from "next/server";
import { CreateApprovalRequestSchema } from "@/lib/schema";
import {
  ApprovalOwnershipError,
  createOrUpdateApprovalRecord,
} from "@/lib/approval-store";
import { checkRateLimit } from "@/lib/rate-limit";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`approvals:${getClientIp(req)}`);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = CreateApprovalRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid approval payload.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  let saved;
  try {
    saved = await createOrUpdateApprovalRecord(parsed.data);
  } catch (error) {
    if (error instanceof ApprovalOwnershipError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
  const { record, ownerKey } = saved;
  return NextResponse.json(
    {
      record,
      ownerKey,
      sharePath: `/approve/${record.id}`,
    },
    { status: 201 }
  );
}
