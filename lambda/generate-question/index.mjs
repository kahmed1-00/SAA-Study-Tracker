// SAA Study Tracker - AI question generator (AWS Lambda, Node.js 20)
// POST { "domain": "secure" | "resilient" | "performance" | "cost" }
// -> { domain, question, choices: [4 strings], answerIndex, explanation }
// The Claude API key lives in Secrets Manager and never reaches the browser.

import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

const DOMAINS = {
  secure: "Design Secure Architectures",
  resilient: "Design Resilient Architectures",
  performance: "Design High-Performing Architectures",
  cost: "Design Cost-Optimized Architectures",
};

const secrets = new SecretsManagerClient({});
let cachedKey = null; // reused across warm invocations

async function getApiKey() {
  if (cachedKey) return cachedKey;
  const out = await secrets.send(new GetSecretValueCommand({ SecretId: process.env.SECRET_ID }));
  cachedKey = (out.SecretString || "").trim();
  return cachedKey;
}

const reply = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

function buildPrompt(domainId) {
  return `Write ONE original practice question for the AWS Certified Solutions Architect - Associate (SAA-C03) exam.
Domain: ${DOMAINS[domainId]}.

Rules:
- Short real-world scenario (2-3 sentences), then ask for the BEST solution.
- Exactly 4 answer choices. Exactly one is correct. Wrong choices must be plausible AWS options.
- Must be accurate for current AWS services. Do not copy real exam or paid practice-test questions.
- Explanation: 1-3 sentences on why the right answer wins and why the others don't.

Reply with ONLY this JSON, no markdown:
{"question": "...", "choices": ["...", "...", "...", "..."], "answerIndex": 0, "explanation": "..."}`;
}

function parseQuestion(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("no JSON in model reply");
  const q = JSON.parse(text.slice(start, end + 1));
  const ok = typeof q.question === "string" && q.question.length > 10 &&
    Array.isArray(q.choices) && q.choices.length === 4 &&
    q.choices.every((c) => typeof c === "string" && c.length > 0) &&
    Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4 &&
    typeof q.explanation === "string";
  if (!ok) throw new Error("model reply did not match the question format");
  return q;
}

export async function handler(event) {
  let body = {};
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString() : event.body;
    body = JSON.parse(raw || "{}");
  } catch {
    return reply(400, { error: "Body must be JSON." });
  }

  const domain = body.domain;
  if (!DOMAINS[domain]) {
    return reply(400, { error: "domain must be one of: " + Object.keys(DOMAINS).join(", ") });
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": await getApiKey(),
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.MODEL,
        max_tokens: 800,
        messages: [{ role: "user", content: buildPrompt(domain) }],
      }),
    });
    if (!res.ok) {
      console.error("Claude API error", res.status, await res.text());
      return reply(502, { error: "The question generator is having trouble. Try again in a minute." });
    }
    const data = await res.json();
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    const q = parseQuestion(text);
    return reply(200, { domain, ...q });
  } catch (err) {
    console.error("generate-question failed", err);
    return reply(500, { error: "Could not generate a question. Try again." });
  }
}
