import { z } from "zod";

const apiKey = process.env.GROQ_API_KEY;
const model = process.env.GROQ_MODEL;

if (!apiKey || !model) {
  console.error("GROQ_API_KEY and GROQ_MODEL must be set.");
  process.exit(1);
}

const schema = z.object({ greeting: z.string(), isTest: z.boolean() });

const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model,
    messages: [
      {
        role: "user",
        content: "Reply with a one-sentence greeting and set isTest to true.",
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "smoke_test",
        strict: false,
        schema: z.toJSONSchema(schema),
      },
    },
  }),
});

const body = await response.json();

if (!response.ok) {
  console.error(response.status, body.error?.message ?? "Request failed");
  process.exit(1);
}

console.log(schema.parse(JSON.parse(body.choices[0].message.content)));