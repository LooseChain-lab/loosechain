import { createClient } from "jsr:@supabase/supabase-js@2";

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

    const { amount_cents, merchant_id } = await req.json();
    if (!Number.isInteger(amount_cents) || amount_cents <= 0) {
      return new Response(JSON.stringify({ error: "Invalid redemption amount" }), { status: 400 });
    }
    if (!merchant_id) {
      return new Response(JSON.stringify({ error: "Missing merchant_id" }), { status: 400 });
    }

    // Calculate how much this customer has actually earned at this specific
    // merchant, net of anything already redeemed there — never trust the
    // client's idea of their own balance.
    const { data: entries, error: entriesError } = await adminClient
      .from("ledger_entries")
      .select("amount_cents")
      .eq("account_id", user.id)
      .eq("merchant_id", merchant_id);

    if (entriesError) {
      return new Response(JSON.stringify({ error: entriesError.message }), { status: 500 });
    }

    const availableAtMerchant = (entries ?? []).reduce((sum, e) => sum + e.amount_cents, 0);

    if (amount_cents > availableAtMerchant) {
      return new Response(
        JSON.stringify({ error: "Insufficient balance at this merchant", availableAtMerchant }),
        { status: 400 },
      );
    }

    // Record the redemption as a negative ledger entry, tagged to this merchant
    const { data: ledgerEntry, error: ledgerError } = await adminClient
      .from("ledger_entries")
      .insert({
        account_id: user.id,
        amount_cents: -amount_cents,
        type: "redemption",
        merchant_id,
      })
      .select()
      .single();

    if (ledgerError) {
      return new Response(JSON.stringify({ error: ledgerError.message }), { status: 500 });
    }

    return new Response(
      JSON.stringify({ ledgerEntry, remainingAtMerchant: availableAtMerchant - amount_cents }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});