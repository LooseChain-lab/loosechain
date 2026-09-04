import { createClient } from "jsr:@supabase/supabase-js@2";
import { calculateRoundUp } from "../log-purchase/roundup.ts";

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

    const { amount_cents, campaign_id } = await req.json();
    if (!Number.isInteger(amount_cents) || amount_cents <= 0) {
      return new Response(JSON.stringify({ error: "Invalid purchase amount" }), { status: 400 });
    }
    if (!campaign_id) {
      return new Response(JSON.stringify({ error: "Missing campaign_id" }), { status: 400 });
    }

    const { data: campaign, error: campaignError } = await adminClient
      .from("campaigns")
      .select("budget_cents, amount_used_cents, status")
      .eq("id", campaign_id)
      .single();

    if (campaignError || !campaign) {
      return new Response(JSON.stringify({ error: "Campaign not found" }), { status: 404 });
    }
    if (campaign.status !== "active") {
      return new Response(JSON.stringify({ error: "Campaign is not active" }), { status: 400 });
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
    const remaining = campaign.budget_cents - campaign.amount_used_cents;
    if (roundUpAmount > remaining) {
      return new Response(JSON.stringify({ error: "Insufficient campaign budget remaining" }), { status: 400 });
    }

    const { data: purchase, error: purchaseError } = await adminClient
      .from("purchases")
      .insert({ account_id: user.id, amount_cents, currency: account.currency })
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
        type: "merchant_sponsored_roundup",
        campaign_id,
      })
      .select()
      .single();

    if (ledgerError) {
      return new Response(JSON.stringify({ error: ledgerError.message }), { status: 500 });
    }

    const { error: updateError } = await adminClient
      .from("campaigns")
      .update({ amount_used_cents: campaign.amount_used_cents + roundUpAmount })
      .eq("id", campaign_id);

    if (updateError) {
      return new Response(JSON.stringify({ error: updateError.message }), { status: 500 });
    }

    return new Response(
      JSON.stringify({ purchase, roundUpAmount, ledgerEntry, remainingBudget: remaining - roundUpAmount }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});