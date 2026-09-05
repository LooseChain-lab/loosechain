import { createClient } from "jsr:@supabase/supabase-js@2";
import { calculateRoundUp } from "./roundup.ts";

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), { status: 401 });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("PROJECT_ANON_KEY");

    const userClient = createClient(supabaseUrl, anonKey!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), { status: 401 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { amount_cents, idempotency_key, merchant_id } = await req.json();
    if (!Number.isInteger(amount_cents) || amount_cents <= 0) {
      return new Response(JSON.stringify({ error: "Invalid purchase amount" }), { status: 400 });
    }

    if (idempotency_key) {
      const { data: existing } = await adminClient
        .from("purchases")
        .select("*, ledger_entries(*)")
        .eq("account_id", user.id)
        .eq("idempotency_key", idempotency_key)
        .maybeSingle();

      if (existing) {
        return new Response(
          JSON.stringify({
            purchase: existing,
            roundUpAmount: existing.ledger_entries[0]?.amount_cents ?? 0,
            ledgerEntry: existing.ledger_entries[0],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    const { data: account, error: accountError } = await adminClient
      .from("accounts")
      .select("round_up_unit, currency")
      .eq("id", user.id)
      .single();

    if (accountError || !account) {
      return new Response(JSON.stringify({ error: "Account not found" }), { status: 404 });
    }

    const roundUpAmount = calculateRoundUp(amount_cents, account.round_up_unit);

    const { data: purchase, error: purchaseError } = await adminClient
      .from("purchases")
      .insert({
        account_id: user.id,
        amount_cents,
        currency: account.currency,
        idempotency_key,
        merchant_id: merchant_id ?? null,
      })
      .select()
      .single();

    if (purchaseError) {
      return new Response(JSON.stringify({ error: purchaseError.message }), { status: 500 });
    }

    const { data: ledgerEntry, error: ledgerError } = await adminClient
      .from("ledger_entries")
      .insert({
        account_id: user.id,
        purchase_id: purchase.id,
        amount_cents: roundUpAmount,
        type: "roundup_credit",
        merchant_id: merchant_id ?? null,
      })
      .select()
      .single();

    if (ledgerError) {
      return new Response(JSON.stringify({ error: ledgerError.message }), { status: 500 });
    }

    return new Response(
      JSON.stringify({ purchase, roundUpAmount, ledgerEntry }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});