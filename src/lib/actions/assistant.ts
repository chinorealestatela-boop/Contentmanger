"use server";

import { requireScope, blockFinanceManagerFromSales } from "@/lib/queries/scope";
import { getActiveProvider, type AssistantMessage } from "@/lib/ai/provider";

export async function askAssistant(query: string, history: AssistantMessage[] = []) {
  const scope = await requireScope();
  // This assistant's queries (src/lib/ai/internal-provider.ts) use
  // leadScopeWhere/customerScopeWhere, which return every lead/customer
  // once viewAll is true — exactly what a Finance Manager has, so this
  // action is a real path to unsold-lead data that bypasses every
  // sales-page block above. Block it here too, not just in the UI, so a
  // direct call to this action can't be used to route around the page
  // blocks either. A finance-specific assistant (Phase 9) was explicitly
  // deferred pending an ANTHROPIC_API_KEY, not built as a workaround here.
  blockFinanceManagerFromSales(scope);
  const provider = await getActiveProvider();
  const result = await provider.respond({ query, history, scope });
  return { ...result, providerName: provider.name };
}
