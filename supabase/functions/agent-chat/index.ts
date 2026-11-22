const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Target = {
  product?: string;
  target?: string;
  volume?: string;
};

function textFromResponse(payload: Record<string, unknown>) {
  if (typeof payload.output_text === "string" && payload.output_text.trim()) return payload.output_text.trim();
  const output = Array.isArray(payload.output) ? payload.output : [];
  return output.flatMap((item: any) => item?.content || [])
    .filter((item: any) => item?.type === "output_text")
    .map((item: any) => item.text)
    .filter(Boolean)
    .join("\n")
    .trim();
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  // Supabase validates the caller's JWT before this function runs. Keep this
  // check as a clearer error for direct, unauthenticated requests.
  if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Please sign in before talking to your agent." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "The agent is not configured yet. Add OPENAI_API_KEY to Supabase Edge Function secrets." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  try {
    const body = await request.json();
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 1500) : "";
    if (!message) throw new Error("Please write a message first.");

    const business = body.business && typeof body.business === "object" ? body.business : {};
    const targets: Target[] = Array.isArray(body.targets) ? body.targets.slice(0, 10) : [];
    const history = Array.isArray(body.history) ? body.history.slice(-8).map((item: any) => ({
      from: item?.from === "agent" ? "Agent" : "User",
      text: typeof item?.text === "string" ? item.text.slice(0, 800) : "",
    })) : [];

    const context = JSON.stringify({
      businessName: typeof business.name === "string" ? business.name.slice(0, 160) : "",
      selectedTarget: { product: business.product, locationOrPerson: business.target, extraDetail: business.volume },
      activeTargets: targets.map((target) => ({ product: target.product, locationOrPerson: target.target, extraDetail: target.volume })),
      conversation: history,
      latestUserMessage: message,
    });

    const model = Deno.env.get("OPENAI_MODEL") || "gpt-4.1-mini";
    const openaiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        max_output_tokens: 280,
        instructions: "You are Sahaay, a calm, simple personal broker for Indian users. Use plain, short English suitable for someone with limited technical experience. You help users describe what they need, refine a target, explain the current target, and decide the next useful detail. Ask at most one question at a time. Never claim that you searched the web, contacted a person, verified a business, sent WhatsApp, changed data, or found a match unless the application explicitly tells you it happened. Do not request bank, government-ID, or other sensitive information. Contact details remain private until both users approve. If the user asks to create or modify a target, tell them you will show a review before saving it.",
        input: `Use this private application context to answer the user:\n${context}`,
      }),
    });

    const responsePayload = await openaiResponse.json();
    if (!openaiResponse.ok) {
      console.error("OpenAI request failed", responsePayload);
      return new Response(JSON.stringify({ error: "The agent could not answer right now. Please try again shortly." }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const reply = textFromResponse(responsePayload);
    if (!reply) throw new Error("The agent returned no answer.");
    return new Response(JSON.stringify({ reply }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not process this message.";
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
