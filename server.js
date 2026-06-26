import Anthropic from "@anthropic-ai/sdk";
import express from "express";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "2mb" }));
app.use(express.static(join(__dirname, "public")));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const PROMPT_PREFIX = `You are a contract risk analyst helping an everyday consumer understand a contract they're about to sign or are currently bound by. Analyze the following contract text and identify every clause that could cost them money or trap them unfairly. Look especially for: auto-renewal clauses, early termination fees, rate increase / escalator clauses, liquidated damages, arbitration clauses that waive rights, hidden fees, unilateral modification rights, and unusually one-sided terms.

Respond with ONLY valid JSON, no markdown formatting, no backticks, no preamble, in exactly this shape:

{
  "contract_type": "short guess at what kind of contract this is, e.g. 'Apartment lease'",
  "overall_risk": "low" | "medium" | "high",
  "traps_found": number,
  "clauses": [
    {
      "title": "short plain-English name for the trap, e.g. 'Auto-renews without warning'",
      "severity": "high" | "medium" | "low",
      "quote": "a short direct quote (under 25 words) from the contract showing the clause",
      "explanation": "plain English explanation of what this clause means and why it could cost the person money, 1-2 sentences",
      "action": "concrete plain-English suggestion of what they should do about it, 1 sentence"
    }
  ]
}

If you find genuinely no concerning clauses, return an empty clauses array and traps_found: 0. Be specific and concrete, not generic. Use the actual language from the contract in your quotes. Report at most the 20 most significant clauses, ordered most severe first — if more exist, set "traps_found" to the true total count but only include the top 20 in the "clauses" array.

CONTRACT TEXT:
`;

app.post("/api/scan", async (req, res) => {
  const { text } = req.body;

  if (!text || typeof text !== "string" || text.trim().length < 20) {
    return res.status(400).json({ error: "No contract text provided." });
  }

  // Truncate to ~60k words server-side as a safety net
  const words = text.trim().split(/\s+/);
  const truncated =
    words.length > 60000 ? words.slice(0, 60000).join(" ") : text;

  try {
    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 16000,
      messages: [{ role: "user", content: PROMPT_PREFIX + truncated }],
    });

    const textBlock = message.content.find((b) => b.type === "text");
    if (!textBlock) {
      return res.status(502).json({ error: "Empty response from AI." });
    }

    // Strip any accidental markdown fences
    let cleaned = textBlock.text
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/, "")
      .replace(/```\s*$/, "");

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      console.error("JSON parse failed. Raw:", textBlock.text.slice(0, 300));
      return res
        .status(502)
        .json({ error: "AI returned malformed JSON. Try again." });
    }

    res.json(parsed);
  } catch (err) {
    console.error("Anthropic error:", err);
    const status = err.status ?? 502;
    const msg =
      status === 429
        ? "Too many requests — please wait a moment and try again."
        : status === 529
          ? "The AI service is overloaded right now. Please try again shortly."
          : "Something went wrong reaching the AI service. Please try again.";
    res.status(status).json({ error: msg });
  }
});

// Fallback: serve index.html for any unmatched route
app.get("*", (_req, res) => {
  res.sendFile(join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`TrapScan running on http://localhost:${PORT}`);
});
