import { NextRequest, NextResponse } from "next/server";
import { SubmitApprovalActionSchema } from "@/lib/schema";
import { appendApprovalAction, getApprovalRecord } from "@/lib/approval-store";
import { checkRateLimit } from "@/lib/rate-limit";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const record = await getApprovalRecord(id);
  if (!record) {
    return NextResponse.json(
      { error: "Approval link not found or expired." },
      { status: 404 }
    );
  }

  return NextResponse.json({ record }, { status: 200 });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(`approvals-post:${getClientIp(req)}`);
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

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = SubmitApprovalActionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid comment or approval action.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const updated = await appendApprovalAction(id, parsed.data);
  if (!updated) {
    return NextResponse.json(
      { error: "Approval link not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ record: updated }, { status: 200 });
}
