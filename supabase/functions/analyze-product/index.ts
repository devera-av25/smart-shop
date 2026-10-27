import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const CATEGORIES = ["Groceries", "Dairy", "Household", "Personal care", "Other"] as const;

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: cors });
}
const schema = {
  type: "object",
  additionalProperties: false,
  required: ["product_name", "price_text", "category", "confidence", "multiple_products", "note"],
  properties: {
    product_name: { type: ["string", "null"] },
    price_text: { type: ["string", "null"] },
    category: { type: "string", enum: CATEGORIES },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    multiple_products: { type: "boolean" },
    note: { type: "string" },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply(405, { code: "method_not_allowed", message: "POST is required" });

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { code: "unauthorized", message: "Please sign in first" });

  // Never use a client-side API key or the previous provider: only owner-configured DeepSeek is accepted.
  const apiKey = Deno.env.get("DEEPSEEK_API_KEY");
  if (!apiKey) {
    return reply(503, { code: "vision_not_configured", message: "DeepSeek recognition is not enabled yet. Please enter details manually." });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !anonKey) return reply(503, { code: "backend_unavailable", message: "Recognition is temporarily unavailable." });

  try {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: "Bearer " + token } },
    });
    const { data: userData, error: userError } = await client.auth.getUser(token);
    if (userError || !userData.user) return reply(401, { code: "unauthorized", message: "Please sign in again" });

    // Photos are supplied transiently by the signed-in client; analysis does not add a cart item.
    // Reject oversized bodies before the paid call. This also bounds base64 memory usage.
    const length = Number(req.headers.get("content-length") || "0");
    if (length > 3_000_000) return reply(413, { code: "image_too_large", message: "Image is too large to analyze" });
    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || !("image_base64" in body)) {
      return reply(400, { code: "invalid_image", message: "A JPEG image is required" });
    }
    const image = (body as { image_base64: unknown }).image_base64;
    if (typeof image !== "string" || image.length < 200 || image.length > 2_700_000 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
      return reply(400, { code: "invalid_image", message: "Provide one JPEG image smaller than 2 MB" });
    }

    // Atomic per-user quota, enforced inside the hosted database.
    const claim = await client.rpc("claim_ai_scan_attempt");
    if (claim.error) {
      const exceeded = claim.error.message.includes("Daily AI scan limit");
      return reply(exceeded ? 429 : 503, {
        code: exceeded ? "daily_limit" : "quota_unavailable",
        message: exceeded ? "Your daily AI scan allowance is used. Manual entry is still available." : "Recognition is temporarily unavailable.",
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    let response: Response;
    try {
      response = await fetch("https://api.deepseek.com/responses", {
        method: "POST",
        signal: controller.signal,
        headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "deepseek-flash",
          reasoning: { effort: "none" }, // Non-thinking mode to minimize per-scan latency and cost.
          store: false,
          max_output_tokens: 450,
          text: { format: { type: "json_schema", name: "shop_mart_product", strict: true, schema } },
          input: [{
            role: "user",
            content: [
              { type: "input_text", text:
                "Inspect this single retail product, shelf label, or price tag for Smart Shop in the Philippines. " +
                "Return the product name when readable or visually identifiable. A category MUST be one of " +
                "Groceries, Dairy, Household, Personal care, Other. Choose the most relevant category based on " +
                "the visible item, even if the written label has no category. Dairy includes milk/cheese/yogurt; " +
                "Household includes cleaning/laundry supplies; Personal care includes hygiene/skincare. " +
                "Price_text must contain ONLY the digits and optional decimal digits of ONE clearly visible " +
                "UNIT price associated with that exact product; use null if no legible price, multiple competing " +
                "prices, ambiguous promotions, or product/label mismatch. NEVER infer a price from brand or memory. " +
                "If several products are equally prominent, set multiple_products=true and price_text=null. " +
                "Do not return a total, subtotal, weight or discount as a unit price. " +
                "Provide a short note about uncertainty; keep it under 100 characters."
              },
              { type: "input_image", image_url: "data:image/jpeg;base64," + image, detail: "high" },
            ],
          }],
        }),
      });
    } finally {
      clearTimeout(timeout);
    }
    if (!response.ok) {
      console.error("DeepSeek scan HTTP status", response.status);
      return reply(503, { code: "provider_unavailable", message: "DeepSeek is unavailable. You can enter the item manually." });
    }
    const result = await response.json();
    if (result?.status === "incomplete" || result?.status === "failed") throw new Error("Incomplete DeepSeek analysis");
    const text = result?.output?.flatMap((o: { content?: Array<{ type: string; text?: string }> }) => o.content ?? [])
      ?.find((c: { type: string; text?: string }) => c.type === "output_text")?.text;
    if (typeof text !== "string") throw new Error("No structured model output");
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid model output");
    const data = parsed as {
      product_name: unknown; price_text: unknown; category: unknown;
      confidence: unknown; multiple_products: unknown; note: unknown;
    };

    let name = typeof data.product_name === "string" ? data.product_name.trim().slice(0, 100) : null;
    if (!name) name = null;
    let price = typeof data.price_text === "string" ? data.price_text.trim() : null;
    if (!price || !/^\d{1,6}(?:\.\d{1,2})?$/.test(price) || Number(price) <= 0) price = null;
    const multiple = data.multiple_products === true;
    if (multiple) price = null;
    const category = CATEGORIES.includes(data.category as typeof CATEGORIES[number])
      ? data.category : "Other";
    const confidence = ["high", "medium", "low"].includes(String(data.confidence))
      ? data.confidence : "low";

    return reply(200, {
      product_name: name,
      price_text: price,
      category,
      confidence,
      multiple_products: multiple,
      note: typeof data.note === "string" ? data.note.slice(0, 100) : "",
      remaining_today: claim.data === null ? null : Number(claim.data),
      unlimited_scans: claim.data === null,
    });
  } catch (error) {
    console.error("AI scan failed", error instanceof Error ? error.name : "unknown");
    return reply(503, { code: "scan_failed", message: "Could not analyze the photo. Manual entry is available." });
  }
});
