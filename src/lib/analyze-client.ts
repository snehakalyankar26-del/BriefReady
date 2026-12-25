import { runRuleEngineOnMessages } from "./rule-engine";
import {
  AnalyzeRequestSchema,
  AnalyzeResponseSchema,
  type AnalyzeMode,
  type AnalyzeResponse,
  type ClientMessage,
} from "./schema";

export type AnalyzeResult =
  | { ok: true; data: AnalyzeResponse }
  | { ok: false; error: string };

interface Options {
  messages: ClientMessage[];
  rulesOnly: boolean;
  mode: AnalyzeMode;
  fetcher?: typeof fetch;
  online?: boolean;
}

/**
 * Rules-only and offline reviews run entirely in the browser, so nothing is
 * sent anywhere. The server is only used for AI-assisted extraction.
 */
export async function analyze({
  messages,
  rulesOnly,
  mode,
  fetcher = fetch,
  online = typeof navigator === "undefined" ? true : navigator.onLine,
}: Options): Promise<AnalyzeResult> {
  const request = AnalyzeRequestSchema.safeParse({ messages, rulesOnly, mode });
  if (!request.success) {
    return { ok: false, error: request.error.issues[0]?.message ?? "Invalid input." };
  }

  const local = (fallbackReason: string | null): AnalyzeResult => ({
    ok: true,
    data: runRuleEngineOnMessages(messages, { mode, fallbackReason }),
  });

  if (rulesOnly) return local(null);
  if (!online) return local("You are offline, so the on-device rules were used.");

  try {
    const res = await fetcher("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, rulesOnly, mode }),
    });
    if (res.status >= 500) return local("The server failed, so the on-device rules were used.");
    const json: unknown = await res.json();
    if (!res.ok) {
      const error = (json as { error?: unknown } | null)?.error;
      return {
        ok: false,
        error: typeof error === "string" ? error : "Could not review the request. Please try again.",
      };
    }
    const parsed = AnalyzeResponseSchema.safeParse(json);
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, error: "Received an unexpected review response from the server." };
  } catch {
    return local("The server could not be reached, so the on-device rules were used.");
  }
}
