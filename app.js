const PHASES = [
  {
    id: 1,
    title: "Phase 1: LLM APIs (Days 1–15 | 30 Hours)",
    tag: "Days 01–15 • 30 Hrs",
    amber: false,
    overview:
      "Before using high-level frameworks, you must master raw LLM HTTP/SDK mechanics: how text becomes tokens, why LLMs are stateless, how to force 100% valid JSON with Zod, and how to route between OpenAI and Gemini with production retry logic.",
    stack: ["TypeScript", "Node.js 20+", "openai", "@google/genai", "zod"],
    lessons: [
      {
        id: "p1-d1-3",
        days: "D1–D3 (6 hrs)",
        theory: "2h: Tokens, Context & Temp",
        coding: "4h: Init TypeScript Node & first API call",
        isProject: false,
        mentalModel:
          "An LLM does not read characters or words—it predicts the next token ID from a probability distribution. Temperature scales that distribution: 0.0 picks the single highest-probability token every time; 1.0 flattens probabilities for creative variety.",
        summary:
          "Learn how Byte-Pair Encoding (BPE) splits text into subword tokens, how the context window acts as the model's total working memory (input + output combined), and how temperature & max_tokens control cost and determinism.",
        points: [
          "Token Math: 1 token ≈ 4 characters in English (~750 words = 1,000 tokens). Code and JSON use more tokens than plain prose.",
          "Context Window: Both your prompt (input) and the model's reply (output) count toward the context limit and billing.",
          "Temperature (0.0–2.0): Use 0.0–0.2 for extraction, classification, and TypeScript code; use 0.7–0.9 for brainstorming."
        ],
        installCmd: "npm init -y && npm install openai dotenv && npm install -D typescript tsx @types/node",
        labSteps: [
          "Initialize a TypeScript Node project with tsconfig.json (target ES2022, module NodeNext).",
          "Store OPENAI_API_KEY in .env (and add .env to .gitignore).",
          "Run the script with temperature: 0 vs 1.2 and log response.usage (prompt_tokens, completion_tokens)."
        ],
        filename: "src/first-call.ts",
        code: `import "dotenv/config";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function main() {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.2, // Low temp = deterministic, factual output
    max_tokens: 300,  // Cap output length to control latency & cost
    messages: [
      { role: "user", content: "Explain BPE tokenization in 3 concise bullet points." },
    ],
  });

  console.log(response.choices[0].message.content);
  console.log("Token Usage:", response.usage);
}

main();`,
        pitfalls: [
          "Forgetting to cap max_tokens on untrusted user prompts can cause runaway output costs.",
          "Committing .env to Git—always add .env to .gitignore before your first commit."
        ],
        selfCheck:
          "Can you explain why increasing prompt length reduces the remaining space for completion tokens, and calculate the token cost of a 2,000-word document?",
        resources: [
          { label: "OpenAI API Quickstart", url: "https://platform.openai.com/docs/quickstart" },
          { label: "OpenAI Tokenizer Tool", url: "https://platform.openai.com/tokenizer" }
        ]
      },
      {
        id: "p1-d4-6",
        days: "D4–D6 (6 hrs)",
        theory: "2h: System Prompts & Roles",
        coding: "4h: Prompt templates & CLI chat memory",
        isProject: false,
        mentalModel:
          "LLM APIs have zero memory between HTTP requests. Every 'conversation' is an illusion created by your TypeScript app sending the entire messages[] array (system + past user/assistant turns) on every single API call.",
        summary:
          "Master the three core message roles (system, user, assistant), build reusable prompt template functions, and implement a sliding-window chat memory in a Node.js CLI.",
        points: [
          "System Role: Sets the model's identity, rules, tone, and refusal boundaries. Always placed first.",
          "User & Assistant Roles: Alternate turns so the model sees what it previously said.",
          "Sliding Window Memory: Keep the system message pinned at index 0 and slice the last N turns so you never overflow the context window."
        ],
        installCmd: "npx tsx src/cli-memory.ts",
        labSteps: [
          "Create a typed history array using OpenAI.ChatCompletionMessageParam[].",
          "Build a readline loop that pushes user input, calls the API, and pushes the assistant reply.",
          "Add a helper trimHistory(history, maxTurns) that preserves index 0 (system prompt)."
        ],
        filename: "src/cli-memory.ts",
        code: `import "dotenv/config";
import OpenAI from "openai";
import * as readline from "node:readline/promises";

const openai = new OpenAI();
const history: OpenAI.ChatCompletionMessageParam[] = [
  { role: "system", content: "You are a senior TypeScript mentor. Keep answers under 4 sentences." },
];

function trimHistory(msgs: OpenAI.ChatCompletionMessageParam[], maxTurns = 10) {
  if (msgs.length <= maxTurns + 1) return msgs;
  return [msgs[0], ...msgs.slice(-maxTurns)];
}

async function chatLoop() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  while (true) {
    const input = await rl.question("You: ");
    if (input.trim() === "exit") break;

    history.push({ role: "user", content: input });
    const res = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: trimHistory(history, 12),
    });

    const reply = res.choices[0].message.content ?? "";
    history.push({ role: "assistant", content: reply });
    console.log(\`AI: \${reply}\\n\`);
  }
  rl.close();
}

chatLoop();`,
        pitfalls: [
          "Forgetting to push the assistant's reply back into history[] causes the AI to forget what it just answered.",
          "Sending unbounded history arrays in long sessions causes token costs to grow quadratically."
        ],
        selfCheck:
          "Verify in your CLI that if you tell the AI your name on turn 1, it remembers it on turn 3, and that trimHistory() never deletes the system prompt.",
        resources: [
          { label: "OpenAI Prompt Engineering", url: "https://platform.openai.com/docs/guides/prompt-engineering" },
          { label: "Gemini Text Generation", url: "https://ai.google.dev/gemini-api/docs/text-generation" }
        ]
      },
      {
        id: "p1-d7-9",
        days: "D7–D9 (6 hrs)",
        theory: "2h: Structured JSON Outputs",
        coding: "4h: Enforce strict Zod schemas on LLM",
        isProject: false,
        mentalModel:
          "Prompting 'Please reply in JSON' still fails ~5% of the time (markdown fences, trailing commas, wrong types). Structured Outputs use constrained decoding at the token-sampling level so the model physically cannot emit tokens that violate your JSON Schema.",
        summary:
          "Use OpenAI's zodResponseFormat helper and chat.completions.parse() to get 100% schema-guaranteed, fully typed TypeScript objects back from the LLM.",
        points: [
          "zodResponseFormat(Schema, 'name') compiles your Zod object into a strict JSON Schema.",
          "Strict Mode Rule: Every field in z.object() is required. Use .nullable() instead of .optional() for optional data.",
          "Always inspect message.refusal before reading message.parsed."
        ],
        installCmd: "npm install zod",
        labSteps: [
          "Define a CalendarEventSchema with z.object(), including string, array, and nullable fields.",
          "Call openai.chat.completions.parse() instead of .create().",
          "Inspect completion.choices[0].message.parsed with full TypeScript autocomplete."
        ],
        filename: "src/structured-zod.ts",
        code: `import "dotenv/config";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";

const openai = new OpenAI();

const CalendarEventSchema = z.object({
  name: z.string(),
  date: z.string(),
  participants: z.array(z.string()),
  description: z.string().nullable(), // Strict mode requires .nullable() instead of .optional()
});

async function extractEvent() {
  const completion = await openai.chat.completions.parse({
    model: "gpt-4o",
    messages: [
      { role: "system", content: "Extract event details from the user's text." },
      { role: "user", content: "Alice and Bob have a sprint review next Tuesday on Dec 12." },
    ],
    response_format: zodResponseFormat(CalendarEventSchema, "calendar_event"),
  });

  const msg = completion.choices[0].message;
  if (msg.refusal) {
    console.warn("Model refused:", msg.refusal);
    return;
  }
  console.log("Typed Event:", msg.parsed);
}

extractEvent();`,
        pitfalls: [
          "Using .optional() in Zod without .nullable() will throw a Strict Mode schema error.",
          "Using unsupported Zod refinements like .email() or .min() may fail JSON Schema conversion—keep constraints simple or describe them."
        ],
        selfCheck:
          "Write a Zod schema for an Invoice (vendor, totalAmount, lineItems[]) and extract structured data from a messy paragraph of text.",
        resources: [
          { label: "OpenAI Structured Outputs", url: "https://platform.openai.com/docs/guides/structured-outputs" },
          { label: "Zod Documentation", url: "https://zod.dev/" }
        ]
      },
      {
        id: "p1-d10-12",
        days: "D10–D12 (6 hrs)",
        theory: "2h: Multi-Provider Routing",
        coding: "4h: Connect OpenAI & Gemini SDKs",
        isProject: false,
        mentalModel:
          "Production AI apps rarely rely on a single model. Routing simple classification/summarization to fast models (gpt-4o-mini / gemini-2.5-flash) while reserving flagship models for complex reasoning cuts costs by 80%+ and prevents single-provider outages.",
        summary:
          "Build a unified TypeScript provider abstraction that routes requests between OpenAI and Google Gemini SDKs with a consistent return type.",
        points: [
          "Normalize provider differences (OpenAI messages vs. Gemini contents) behind one clean function.",
          "Use task complexity ('fast' vs 'reasoning') to pick the right model dynamically.",
          "Implement automatic fallback: if Provider A throws a 5xx or 429, fall back to Provider B."
        ],
        installCmd: "npm install @google/genai",
        labSteps: [
          "Add GEMINI_API_KEY to your .env file.",
          "Create generateText(provider, prompt) supporting 'openai' and 'gemini'.",
          "Build a routeWithFallback(prompt) wrapper that catches primary errors and retries on the secondary provider."
        ],
        filename: "src/router.ts",
        code: `import "dotenv/config";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";

const openai = new OpenAI();
const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateText(provider: "openai" | "gemini", prompt: string): Promise<string> {
  if (provider === "openai") {
    const res = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
    });
    return res.choices[0].message.content ?? "";
  }

  const res = await gemini.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });
  return res.text ?? "";
}

export async function generateWithFallback(prompt: string): Promise<string> {
  try {
    return await generateText("openai", prompt);
  } catch (err) {
    console.warn("Primary provider failed, failing over to Gemini...");
    return await generateText("gemini", prompt);
  }
}`,
        pitfalls: [
          "Exposing provider-specific response objects to the rest of your app locks you in—always return a normalized string or typed object."
        ],
        selfCheck:
          "Test generateWithFallback() by temporarily passing an invalid OpenAI key and confirming it seamlessly falls back to Gemini.",
        resources: [
          { label: "Google GenAI JS SDK", url: "https://ai.google.dev/gemini-api/docs/quickstart?lang=node" },
          { label: "OpenAI Node SDK", url: "https://github.com/openai/openai-node" }
        ]
      },
      {
        id: "p1-d13-15",
        days: "D13–D15 (6 hrs)",
        theory: "2h: Error Handling & Retries",
        coding: "4h Project: CLI AI Assistant with JSON",
        isProject: true,
        summary:
          "Ship your Day 15 Milestone Project: a resilient TypeScript CLI AI Assistant that combines exponential backoff retries, multi-provider fallback, and strict Zod JSON output.",
        mentalModel:
          "LLM APIs fail in predictable ways: HTTP 429 (Rate Limit), HTTP 500/503 (Provider Overload), and network timeouts. Exponential backoff with random jitter prevents 'thundering herd' retries when traffic spikes.",
        points: [
          "Only retry transient errors (429, 500, 502, 503, 504)—never retry 400 Bad Request or 401 Unauthorized.",
          "Exponential backoff formula: baseDelay * 2^attempt + randomJitter.",
          "Combine Phase 1 skills into one polished CLI tool (e.g., a Git commit or Task Extractor CLI)."
        ],
        installCmd: "npx tsx src/cli-assistant.ts \"Plan a Next.js auth feature\"",
        labSteps: [
          "Implement withRetry<T>(fn, maxRetries, baseDelayMs) in src/retry.ts.",
          "Wrap your Zod structured output call inside withRetry().",
          "Accept CLI arguments via process.argv[2] and print clean formatted JSON."
        ],
        filename: "src/retry.ts",
        code: `export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 500
): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      const status = err?.status ?? err?.response?.status;
      const retryable = status === 429 || (status >= 500 && status < 600);
      if (!retryable || attempt === maxRetries) throw err;

      const jitter = Math.random() * 200;
      const delay = baseDelayMs * 2 ** attempt + jitter;
      console.warn(\`Retry \${attempt + 1}/\${maxRetries} in \${Math.round(delay)}ms...\`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error("Unreachable");
}`,
        pitfalls: [
          "Retrying 401 (bad API key) or 400 (invalid schema) wastes time and hits rate limits faster."
        ],
        selfCheck:
          "Milestone 1 Check: Does your CLI accept a prompt, retry transient failures, and output 100% valid Zod-typed JSON?",
        resources: [
          { label: "OpenAI Rate Limits Guide", url: "https://platform.openai.com/docs/guides/rate-limits" }
        ]
      }
    ]
  },
  {
    id: 2,
    title: "Phase 2: Vercel AI SDK & Web UI (Days 16–30 | 30 Hours)",
    tag: "Days 16–30 • 30 Hrs",
    amber: false,
    overview:
      "Transition from CLI scripts to full-stack Next.js web apps. Instead of making users stare at a loading spinner for 10 seconds, you will stream tokens in real time via Server-Sent Events (SSE), manage React chat state with useChat, and persist threads in PostgreSQL.",
    stack: ["Next.js App Router", "ai", "@ai-sdk/react", "@ai-sdk/openai", "PostgreSQL"],
    lessons: [
      {
        id: "p2-d16-19",
        days: "D16–D19 (8 hrs)",
        theory: "2h40m: Next.js App Router & streamText",
        coding: "5h20m: Configure streamText API routes",
        isProject: false,
        mentalModel:
          "Standard REST APIs wait for the entire response before sending HTTP 200. Streaming keeps the HTTP connection open and pushes each generated token as a chunk, dropping perceived latency from 8 seconds to ~300ms.",
        summary:
          "Set up a Next.js App Router project and build a streaming POST /api/chat Route Handler using streamText() and convertToModelMessages().",
        points: [
          "Export const maxDuration = 30; in Next.js Route Handlers so serverless functions don't time out mid-stream.",
          "convertToModelMessages(messages) strips UI-only metadata before sending history to the LLM.",
          "result.toUIMessageStreamResponse() formats the stream for @ai-sdk/react."
        ],
        installCmd: "npx create-next-app@latest ai-chat --typescript --tailwind --app && npm install ai @ai-sdk/react @ai-sdk/openai",
        labSteps: [
          "Scaffold a Next.js App Router app and add OPENAI_API_KEY to .env.local.",
          "Create app/api/chat/route.ts with the POST handler below.",
          "Test the endpoint with curl or Postman to observe the streaming chunks."
        ],
        filename: "app/api/chat/route.ts",
        code: `import { openai } from "@ai-sdk/openai";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = streamText({
    model: openai("gpt-4o"),
    system: "You are a helpful, concise full-stack AI assistant.",
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}`,
        pitfalls: [
          "Forgetting await convertToModelMessages(messages) can pass incompatible UI fields to the provider.",
          "Missing maxDuration on Vercel deployments can cut off long responses at 10s."
        ],
        selfCheck:
          "Can you explain the difference between a standard JSON Response and toUIMessageStreamResponse()?",
        resources: [
          { label: "Vercel AI SDK Docs", url: "https://ai-sdk.dev/docs/introduction" },
          { label: "streamText Reference", url: "https://ai-sdk.dev/docs/reference/ai-sdk-core/stream-text" }
        ]
      },
      {
        id: "p2-d20-23",
        days: "D20–D23 (8 hrs)",
        theory: "2h40m: useChat Hook Specs",
        coding: "5h20m: Stream tokens into React UI",
        isProject: false,
        mentalModel:
          "The useChat() hook is your frontend state machine: it handles optimistic user message insertion, opens the streaming fetch to /api/chat, incrementally updates the assistant's message.parts array, and tracks status ('submitted' | 'streaming' | 'ready').",
        summary:
          "Build a responsive, real-time React chat interface using useChat from @ai-sdk/react with auto-scrolling and loading indicators.",
        points: [
          "Mark the component 'use client' at the top of app/page.tsx.",
          "Render message.parts by checking part.type === 'text' (this also prepares you for tool parts in Phase 4).",
          "Use status === 'submitted' to show a 'Thinking...' indicator before the first token arrives."
        ],
        installCmd: "npm run dev",
        labSteps: [
          "Create app/page.tsx as a Client Component using useChat().",
          "Render user messages on the right and assistant messages on the left.",
          "Disable the submit button while status === 'streaming' to prevent duplicate sends."
        ],
        filename: "app/page.tsx",
        code: `"use client";

import { useChat } from "@ai-sdk/react";
import { useState } from "react";

export default function ChatPage() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status } = useChat();

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto p-4 justify-between">
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
        {messages.map((m) => (
          <div key={m.id} className={\`flex \${m.role === "user" ? "justify-end" : "justify-start"}\`}>
            <div className={\`p-3 rounded-lg max-w-[80%] text-sm \${
              m.role === "user" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-900"
            }\`}>
              {m.parts.map((part, i) =>
                part.type === "text" ? <span key={i}>{part.text}</span> : null
              )}
            </div>
          </div>
        ))}
        {status === "submitted" && <div className="text-slate-400 text-sm italic">AI is thinking...</div>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          sendMessage({ parts: [{ type: "text", text: input }] });
          setInput("");
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={status === "streaming"}
          placeholder="Say something..."
          className="flex-1 border rounded-lg px-4 py-2"
        />
        <button type="submit" disabled={status === "streaming" || !input.trim()} className="bg-blue-600 text-white px-4 py-2 rounded-lg">
          Send
        </button>
      </form>
    </div>
  );
}`,
        pitfalls: [
          "Forgetting 'use client' in Next.js App Router will throw a React Hook error.",
          "Sending empty whitespace messages—always guard with if (!input.trim()) return."
        ],
        selfCheck:
          "Open http://localhost:3000, send a message, and verify tokens appear word-by-word without a page reload.",
        resources: [
          { label: "Next.js App Router Guide", url: "https://ai-sdk.dev/docs/getting-started/nextjs-app-router" },
          { label: "useChat Reference", url: "https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-chat" }
        ]
      },
      {
        id: "p2-d24-27",
        days: "D24–D27 (8 hrs)",
        theory: "2h40m: Chat Persistence Schema",
        coding: "5h20m: Save thread history in PostgreSQL",
        isProject: false,
        mentalModel:
          "In-memory useChat state disappears on browser refresh. To persist conversations, save the user's message before calling streamText(), then save the assistant's completed reply inside streamText's server-side onFinish() hook.",
        summary:
          "Design a PostgreSQL schema for threads and messages, and wire onFinish() in your Route Handler to persist every conversation.",
        points: [
          "Create two tables: chat_threads(id, title, created_at) and chat_messages(id, thread_id, role, content, created_at).",
          "Use onFinish({ text, usage }) inside streamText()—it runs automatically on the server once streaming completes.",
          "Fetch saved messages in a Server Component and pass them as initialMessages to useChat()."
        ],
        installCmd: "npm install postgres",
        labSteps: [
          "Create chat_threads and chat_messages tables in Postgres (Supabase, Neon, or local).",
          "Insert the user message at the start of POST /api/chat.",
          "Insert the assistant message inside onFinish({ text })."
        ],
        filename: "app/api/chat/persist.ts",
        code: `import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import sql from "@/lib/db";

export async function POST(req: Request) {
  const { messages, threadId } = await req.json();
  const latestUserMsg = messages[messages.length - 1];

  await sql\`
    INSERT INTO chat_messages (thread_id, role, content)
    VALUES (\${threadId}, 'user', \${latestUserMsg.content})
  \`;

  const result = streamText({
    model: openai("gpt-4o-mini"),
    messages,
    async onFinish({ text }) {
      await sql\`
        INSERT INTO chat_messages (thread_id, role, content)
        VALUES (\${threadId}, 'assistant', \${text})
      \`;
    },
  });

  return result.toUIMessageStreamResponse();
}`,
        pitfalls: [
          "Trying to save the assistant message from the client browser—always persist from the server's onFinish() so it's tamper-proof."
        ],
        selfCheck:
          "Refresh the browser mid-conversation and confirm your previous messages reload from PostgreSQL.",
        resources: [
          { label: "AI SDK Chatbot Persistence", url: "https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence" }
        ]
      },
      {
        id: "p2-d28-30",
        days: "D28–D30 (6 hrs)",
        theory: "2h: UI Polish & Streaming UX",
        coding: "4h Project: Deploy full-stack streaming chat app",
        isProject: true,
        mentalModel:
          "Great AI UX gives users control: the ability to stop a runaway generation, regenerate an answer, and read formatted markdown/code blocks cleanly.",
        summary:
          "Ship your Day 30 Milestone Project: a deployed full-stack Next.js streaming chat app with stop/regenerate controls, markdown rendering, and Postgres persistence.",
        points: [
          "Use stop() from useChat() to abort an in-flight stream immediately.",
          "Render assistant replies with react-markdown + remark-gfm for clean code blocks.",
          "Deploy to Vercel and configure OPENAI_API_KEY and DATABASE_URL."
        ],
        installCmd: "npm install react-markdown",
        labSteps: [
          "Add a 'Stop Generating' button that appears only when status === 'streaming'.",
          "Wrap assistant text in <ReactMarkdown> for formatted lists and code blocks.",
          "Deploy your Next.js app to Vercel and test end-to-end."
        ],
        filename: "components/ChatControls.tsx",
        code: `{status === "streaming" ? (
  <button
    type="button"
    onClick={() => stop()}
    className="px-3 py-2 bg-red-600 text-white rounded-lg"
  >
    Stop Generating
  </button>
) : (
  <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg">
    Send
  </button>
)}`,
        pitfalls: [
          "Rendering raw HTML from an LLM without sanitization is an XSS risk—use react-markdown safely."
        ],
        selfCheck:
          "Milestone 2 Check: Is your Next.js chat app live on a public URL with streaming + Postgres persistence?",
        resources: [
          { label: "AI SDK UI Overview", url: "https://ai-sdk.dev/docs/ai-sdk-ui/overview" }
        ]
      }
    ]
  },
  {
    id: 3,
    title: "Phase 3: RAG & Vector Databases (Days 31–45 | 30 Hours)",
    tag: "Days 31–45 • 30 Hrs",
    amber: false,
    overview:
      "LLMs don't know your private PDFs, company docs, or recent data. Retrieval-Augmented Generation (RAG) solves this in 4 steps: (1) Chunk documents, (2) Embed chunks into 1536-dim vectors, (3) Store & index them in PostgreSQL pgvector, and (4) Retrieve top-K matches at query time to ground the LLM.",
    stack: ["embed / embedMany", "pgvector", "PostgreSQL HNSW", "Cosine Distance (<=>)"],
    lessons: [
      {
        id: "p3-d31-33",
        days: "D31–D33 (6 hrs)",
        theory: "2h: Embeddings & Cosine Similarity",
        coding: "4h: Generate OpenAI text vectors",
        isProject: false,
        mentalModel:
          "An embedding turns a sentence into a list of 1,536 numbers (a point in meaning-space). Sentences with similar meanings ('reset my password' and 'forgot login') point in nearly the same direction, so the angle between them (cosine distance) is close to 0.",
        summary:
          "Generate dense text embeddings using Vercel AI SDK's embed() and embedMany() with OpenAI's text-embedding-3-small model.",
        points: [
          "text-embedding-3-small produces 1536-dimensional vectors and is fast & inexpensive.",
          "Use embedMany() when ingesting documents in batches to reduce HTTP round-trips.",
          "Always use the exact same embedding model for ingestion and user queries."
        ],
        installCmd: "npx tsx lib/embed.ts",
        labSteps: [
          "Create lib/embed.ts exporting embedText() and embedChunks().",
          "Generate embeddings for 3 sentences (2 related, 1 unrelated) and verify vector length === 1536.",
          "Compute cosine similarity between pairs to observe semantic closeness."
        ],
        filename: "lib/embed.ts",
        code: `import { embed, embedMany } from "ai";
import { openai } from "@ai-sdk/openai";

export async function embedText(value: string) {
  const { embedding } = await embed({
    model: openai.embedding("text-embedding-3-small"),
    value,
  });
  return embedding; // number[] of length 1536
}

export async function embedChunks(chunks: string[]) {
  const { embeddings } = await embedMany({
    model: openai.embedding("text-embedding-3-small"),
    values: chunks,
  });
  return embeddings;
}`,
        pitfalls: [
          "Mixing embedding models (e.g., ingesting with text-embedding-3-small and querying with text-embedding-3-large) produces meaningless similarity scores."
        ],
        selfCheck:
          "Why does cosine similarity compare vector angles rather than raw vector length?",
        resources: [
          { label: "AI SDK Embeddings Docs", url: "https://ai-sdk.dev/docs/ai-sdk-core/embeddings" },
          { label: "OpenAI Embeddings Guide", url: "https://platform.openai.com/docs/guides/embeddings" }
        ]
      },
      {
        id: "p3-d34-36",
        days: "D34–D36 (6 hrs)",
        theory: "2h: Document Parsing & Chunking",
        coding: "4h: Extract PDF text & split with overlap",
        isProject: false,
        mentalModel:
          "If you embed an entire 50-page PDF as one vector, its meaning gets averaged into mush. If you split it into 800-character chunks with 100-character overlap, each vector stays sharp and overlapping edges prevent sentences from being cut in half.",
        summary:
          "Parse PDF text in Node.js and implement an overlapping sliding-window chunker that preserves metadata for citations.",
        points: [
          "Target 500–1000 characters per chunk with 10–15% overlap.",
          "Normalize excessive whitespace/newlines before chunking.",
          "Attach metadata ({ filename, page, chunkIndex }) to every chunk."
        ],
        installCmd: "npm install pdf-parse && npm install -D @types/pdf-parse",
        labSteps: [
          "Extract raw text from a sample PDF using pdf-parse.",
          "Pass the text into chunkText(text, 800, 100).",
          "Log the total chunk count and inspect the overlap between chunk[0] and chunk[1]."
        ],
        filename: "lib/chunker.ts",
        code: `export function chunkText(
  text: string,
  chunkSize = 800,
  overlap = 100
): string[] {
  const cleaned = text.replace(/\\s+/g, " ").trim();
  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    const end = Math.min(start + chunkSize, cleaned.length);
    chunks.push(cleaned.slice(start, end));
    if (end === cleaned.length) break;
    start += chunkSize - overlap;
  }

  return chunks;
}`,
        pitfalls: [
          "Setting overlap >= chunkSize causes an infinite loop—always ensure overlap < chunkSize."
        ],
        selfCheck:
          "Verify that the last 100 characters of chunk[0] match the first 100 characters of chunk[1].",
        resources: [
          { label: "Vercel RAG Guide", url: "https://ai-sdk.dev/docs/guides/rag-chatbot" }
        ]
      },
      {
        id: "p3-d37-39",
        days: "D37–D39 (6 hrs)",
        theory: "2h: Vector Storage (pgvector)",
        coding: "4h: Upsert chunks & metadata into PostgreSQL",
        isProject: false,
        mentalModel:
          "You don't need a separate vector database—PostgreSQL's pgvector extension lets you store embeddings right next to your relational data and query them in milliseconds using an HNSW index.",
        summary:
          "Enable pgvector in PostgreSQL, create a VECTOR(1536) table with an HNSW cosine index, and write an ingestion endpoint.",
        points: [
          "VECTOR(1536) must match your embedding model's exact dimensions.",
          "HNSW (Hierarchical Navigable Small World) index gives fast approximate nearest-neighbor search.",
          "Use vector_cosine_ops to optimize for the <=> cosine distance operator."
        ],
        installCmd: "psql $DATABASE_URL -f db/schema.sql",
        labSteps: [
          "Run CREATE EXTENSION IF NOT EXISTS vector; in your Postgres database.",
          "Create the documents table and HNSW index.",
          "Insert embedded chunks with JSONB metadata."
        ],
        filename: "db/schema.sql",
        code: `CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE documents (
  id SERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  embedding VECTOR(1536)
);

-- HNSW index for fast cosine similarity search
CREATE INDEX documents_embedding_idx
  ON documents
  USING hnsw (embedding vector_cosine_ops);`,
        pitfalls: [
          "Passing a 1536-dim vector into a VECTOR(768) column will fail immediately—always match dimensions."
        ],
        selfCheck:
          "Run \\d documents in psql and confirm both the embedding column and HNSW index exist.",
        resources: [
          { label: "pgvector GitHub & Docs", url: "https://github.com/pgvector/pgvector" }
        ]
      },
      {
        id: "p3-d40-42",
        days: "D40–D42 (6 hrs)",
        theory: "2h: Semantic Search & Top-K",
        coding: "4h: Retrieve top-K matches & inject into prompt",
        isProject: false,
        mentalModel:
          "At query time, RAG embeds the user's question, finds the top 5 closest document chunks using ORDER BY embedding <=> queryVector LIMIT 5, and pastes them into the system prompt so the LLM answers from facts rather than guessing.",
        summary:
          "Build the RAG API route that embeds the user's query, runs pgvector cosine search, and streams a grounded answer.",
        points: [
          "The <=> operator computes cosine distance (0 = identical, 2 = opposite).",
          "Instruct the LLM: 'Answer ONLY using the provided context. If not found, say you don't know.'",
          "Number each chunk [1], [2]... so the model can cite its sources."
        ],
        installCmd: "curl -X POST http://localhost:3000/api/rag -d '{\"messages\":[{\"role\":\"user\",\"content\":\"Summarize section 2\"}]}'",
        labSteps: [
          "Embed the latest user message in app/api/rag/route.ts.",
          "Query Postgres with ORDER BY embedding <=> vectorStr::vector LIMIT 5.",
          "Inject the matched chunks into streamText's system prompt."
        ],
        filename: "app/api/rag/route.ts",
        code: `import { embed, streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import sql from "@/lib/db";

export async function POST(req: Request) {
  const { messages } = await req.json();
  const query = messages[messages.length - 1].content;

  const { embedding } = await embed({
    model: openai.embedding("text-embedding-3-small"),
    value: query,
  });

  const vectorStr = \`[\${embedding.join(",")}]\`;
  const matches = await sql\`
    SELECT content, metadata
    FROM documents
    ORDER BY embedding <=> \${vectorStr}::vector
    LIMIT 5
  \`;

  const context = matches.map((r, i) => \`[\${i + 1}] \${r.content}\`).join("\\n\\n");

  const result = streamText({
    model: openai("gpt-4o-mini"),
    system: \`Answer using ONLY this context. Cite sources as [1], [2].\\n\\n\${context}\`,
    messages,
  });

  return result.toUIMessageStreamResponse();
}`,
        pitfalls: [
          "Forgetting ::vector cast in raw SQL causes Postgres type mismatch errors."
        ],
        selfCheck:
          "Ask a question that is NOT in your PDF and verify the AI says it doesn't know instead of hallucinating.",
        resources: [
          { label: "AI SDK RAG Chatbot Guide", url: "https://ai-sdk.dev/docs/guides/rag-chatbot" }
        ]
      },
      {
        id: "p3-d43-45",
        days: "D43–D45 (6 hrs)",
        theory: "2h: Source Citations & UI",
        coding: "4h Project: Complete 'Chat with your PDF' web app",
        isProject: true,
        mentalModel:
          "Users trust RAG apps when they can verify where an answer came from. Formatting retrieved chunk metadata into clickable citation cards turns a black-box chatbot into a verifiable research assistant.",
        summary:
          "Ship your Day 45 Midpoint Milestone Project: a complete 'Chat with your PDF' Next.js app with PDF upload, pgvector indexing, and source citations.",
        points: [
          "Include filename and page number in every chunk's JSONB metadata during ingestion.",
          "Display similarity score (1 - cosine_distance) as a relevance badge.",
          "Midpoint Milestone: 90 hours complete and 3 production AI apps shipped!"
        ],
        installCmd: "npm run build && npm run start",
        labSteps: [
          "Add a PDF upload form that calls /api/ingest to chunk, embed, and store documents.",
          "Format retrieved rows with formatCitations() for the UI.",
          "Render expandable citation chips below each assistant answer."
        ],
        filename: "lib/citations.ts",
        code: `export type Citation = {
  index: number;
  filename: string;
  page: number;
  snippet: string;
};

export function formatCitations(rows: Array<{ content: string; metadata: any }>): Citation[] {
  return rows.map((row, idx) => ({
    index: idx + 1,
    filename: row.metadata?.filename ?? "document.pdf",
    page: row.metadata?.page ?? 1,
    snippet: row.content.slice(0, 140) + "...",
  }));
}`,
        pitfalls: [
          "Uploading large PDFs synchronously in a serverless route can time out—process in chunks or show upload progress."
        ],
        selfCheck:
          "Midpoint Milestone Check: Upload a real PDF, ask 3 specific questions, and verify accurate answers with page citations.",
        resources: [
          { label: "Vercel AI SDK RAG Guide", url: "https://ai-sdk.dev/docs/guides/rag-chatbot" }
        ]
      }
    ]
  },
  {
    id: 4,
    title: "Phase 4: Tool Calling & SQL (Days 46–60 | 30 Hours)",
    tag: "Days 46–60 • 30 Hrs",
    amber: true,
    overview:
      "Move from passive Q&A to active software execution. In Phase 4, you give the LLM typed TypeScript tools (defined with Zod) so it can query live SQL databases, run multi-step reasoning loops, and render rich interactive React UI cards (Generative UI) instead of plain text.",
    stack: ["AI SDK tool()", "Zod inputSchema", "maxSteps", "PostgreSQL", "Generative UI"],
    lessons: [
      {
        id: "p4-d46-49",
        days: "D46–D49 (8 hrs)",
        theory: "2h40m: Function Schemas",
        coding: "5h20m: Zod TypeScript tools",
        isProject: false,
        mentalModel:
          "The LLM never executes your TypeScript functions directly. Instead, it outputs a structured JSON request ('call productSearch with { query: \"keyboard\", maxPrice: 120 }'). Your server runs the execute() function and hands the result back.",
        summary:
          "Define type-safe tools using tool() and Zod inputSchema with clear .describe() hints so the model knows when and how to call each function.",
        points: [
          "The description and Zod .describe() strings are the model's API documentation—write them clearly.",
          "Keep each tool focused on one responsibility (e.g., searchCatalog vs getOrderDetails).",
          "Always validate and sanitize inputs inside execute()."
        ],
        installCmd: "npm install ai zod",
        labSteps: [
          "Create ai/tools.ts and define productSearchTool with Zod inputSchema.",
          "Add .describe() annotations to every parameter.",
          "Test calling the tool's execute() function directly in TypeScript."
        ],
        filename: "ai/tools.ts",
        code: `import { tool } from "ai";
import { z } from "zod";

export const productSearchTool = tool({
  description: "Search the e-commerce catalog by keyword and optional max price",
  inputSchema: z.object({
    query: z.string().describe("Product search keyword, e.g. 'mechanical keyboard'"),
    maxPrice: z.number().optional().describe("Maximum price in USD"),
  }),
  execute: async ({ query, maxPrice }) => {
    // Replace with real PostgreSQL query
    return {
      results: [
        { id: "sku-101", name: "Keychron K2 Pro", price: 99, stock: 14 },
      ],
      query,
      maxPrice,
    };
  },
});`,
        pitfalls: [
          "Vague tool descriptions cause the model to either never call the tool or pass wrong arguments."
        ],
        selfCheck:
          "Can you trace the exact JSON round-trip between the LLM requesting a tool call and your server returning the result?",
        resources: [
          { label: "AI SDK Tool Calling Docs", url: "https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling" }
        ]
      },
      {
        id: "p4-d50-53",
        days: "D50–D53 (8 hrs)",
        theory: "2h40m: Multi-Step Execution Loops",
        coding: "5h20m: Safe SQL query handlers",
        isProject: false,
        mentalModel:
          "By default, an LLM stops after generating a tool call. Setting maxSteps: 5 tells the Vercel AI SDK to automatically run your execute() function, feed the database rows back to the LLM, and let the LLM either call another tool or write the final summary.",
        summary:
          "Build safe, parameterized SQL tools in Next.js and enable multi-step execution loops with maxSteps.",
        points: [
          "Never let an LLM write raw SQL strings for execution—use parameterized queries with Zod-validated inputs.",
          "maxSteps: 5 enables multi-turn tool chains (e.g., look up user -> look up orders -> summarize).",
          "Return concise JSON from SQL tools so you don't flood the context window."
        ],
        installCmd: "npx tsx scripts/seed-orders.ts",
        labSteps: [
          "Create an orders table in Postgres and seed 5 sample rows.",
          "Wire queryOrders into streamText({ tools: { queryOrders }, maxSteps: 5 }).",
          "Ask 'What is the status of alice@example.com's latest order?' and watch the 2-step loop."
        ],
        filename: "app/api/sql-agent/route.ts",
        code: `import { streamText, tool } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import sql from "@/lib/db";

export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = streamText({
    model: openai("gpt-4o"),
    system: "You are an e-commerce analyst. Use queryOrders to look up customer orders.",
    messages,
    maxSteps: 5, // Allows: User -> Tool Call -> Tool Result -> Final Answer
    tools: {
      queryOrders: tool({
        description: "Fetch recent orders for a customer email",
        inputSchema: z.object({ email: z.string().email() }),
        execute: async ({ email }) => {
          return await sql\`
            SELECT id, total_usd, status, created_at
            FROM orders
            WHERE customer_email = \${email}
            ORDER BY created_at DESC
            LIMIT 5
          \`;
        },
      }),
    },
  });

  return result.toUIMessageStreamResponse();
}`,
        pitfalls: [
          "Forgetting maxSteps causes the stream to end right after the tool call with no conversational reply."
        ],
        selfCheck:
          "Verify in your network tab that the assistant calls queryOrders and then writes a natural-language summary of the returned rows.",
        resources: [
          { label: "Multi-Step Tool Calls", url: "https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling#multi-step-calls" }
        ]
      },
      {
        id: "p4-d54-57",
        days: "D54–D57 (8 hrs)",
        theory: "2h40m: Generative UI Patterns",
        coding: "5h20m: Render React UI cards from tool calls",
        isProject: false,
        mentalModel:
          "Treat the LLM as a component router, not a code generator. When the LLM invokes queryOrders, your React UI intercepts message.toolInvocations and renders a polished <OrderSummaryCard /> component with the structured JSON result.",
        summary:
          "Map incoming toolInvocations in useChat to rich React UI components with smooth loading skeletons.",
        points: [
          "Inspect state on each toolInvocation: show a loading skeleton when state !== 'result'.",
          "Pass toolInvocation.result directly as typed props to your React card.",
          "Keep AI State (JSON) and UI State (React components) cleanly decoupled."
        ],
        installCmd: "npm run dev",
        labSteps: [
          "Build an <OrderSummaryCard orders={...} /> React component.",
          "Map message.toolInvocations inside your chat message list.",
          "Show a 'Querying database...' skeleton while the tool is executing."
        ],
        filename: "components/GenerativeChat.tsx",
        code: `{message.toolInvocations?.map((invocation) => {
  const { toolCallId, toolName, state } = invocation;

  if (state !== "result") {
    return (
      <div key={toolCallId} className="p-3 rounded-lg bg-slate-100 text-sm text-slate-500 animate-pulse">
        Querying database...
      </div>
    );
  }

  if (toolName === "queryOrders") {
    return <OrderSummaryCard key={toolCallId} orders={invocation.result} />;
  }

  return null;
})}`,
        pitfalls: [
          "Asking the LLM to output raw JSX/HTML strings—this is brittle and insecure. Always route to predefined React components."
        ],
        selfCheck:
          "Ask about an order and confirm a styled React card renders inline inside the chat stream.",
        resources: [
          { label: "Generative UI Guide", url: "https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces" }
        ]
      },
      {
        id: "p4-d58-60",
        days: "D58–D60 (6 hrs)",
        theory: "2h: Tool Testing & Guardrails",
        coding: "4h Project: E-Commerce SQL Assistant",
        isProject: true,
        mentalModel:
          "Because tools touch real databases, you must test their execute() handlers deterministically with Vitest and enforce authorization checks so User A cannot query User B's orders.",
        summary:
          "Ship your Day 60 Milestone Project: a tested, access-scoped E-Commerce SQL Assistant with Generative UI product and order cards.",
        points: [
          "Write Vitest unit tests for every tool's execute() function.",
          "Scope SQL WHERE clauses to the authenticated session userId.",
          "Combine product search + order lookup in a single multi-tool assistant."
        ],
        installCmd: "npm install -D vitest && npx vitest run",
        labSteps: [
          "Write unit tests in tests/tools.test.ts for productSearchTool and queryOrders.",
          "Add user-scoping guardrails to your SQL queries.",
          "Ship your Day 60 E-Commerce Assistant."
        ],
        filename: "tests/tools.test.ts",
        code: `import { describe, it, expect } from "vitest";
import { productSearchTool } from "../ai/tools";

describe("productSearchTool", () => {
  it("returns matching products within budget", async () => {
    const res = await productSearchTool.execute(
      { query: "keyboard", maxPrice: 120 },
      { toolCallId: "test-1", messages: [] }
    );
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0].price).toBeLessThanOrEqual(120);
  });
});`,
        pitfalls: [
          "Trusting an email or userId passed by the LLM without checking the server session allows prompt-injection data leaks."
        ],
        selfCheck:
          "Milestone 4 Check: All Vitest tool tests pass and your E-Commerce Assistant renders both product and order UI cards.",
        resources: [
          { label: "AI SDK Testing Guide", url: "https://ai-sdk.dev/docs/ai-sdk-core/testing" }
        ]
      }
    ]
  },
  {
    id: 5,
    title: "Phase 5: LangGraph.js Agent Workflows (Days 61–75 | 30 Hours)",
    tag: "Days 61–75 • 30 Hrs",
    amber: true,
    overview:
      "Simple tool loops break down on complex, long-running workflows that need branching, retries, persistence, and human approval. LangGraph.js models your agent as an explicit TypeScript StateGraph—a state machine with nodes, conditional edges, checkpoints, and Human-in-the-Loop pauses.",
    stack: ["@langchain/langgraph", "@langchain/core", "@langchain/openai", "MemorySaver", "interrupt()"],
    lessons: [
      {
        id: "p5-d61-63",
        days: "D61–D63 (6 hrs)",
        theory: "2h: LangChain.js Core Abstractions",
        coding: "4h: Runnable chains & model wrappers",
        isProject: false,
        mentalModel:
          "Every component in LangChain.js (prompts, models, parsers) implements the Runnable interface (.invoke, .stream, .batch), allowing you to snap them together with .pipe() like Unix pipes.",
        summary:
          "Install @langchain/langgraph and @langchain/core, and build composable Runnable chains with ChatPromptTemplate and ChatOpenAI.",
        points: [
          "Runnables share a uniform .invoke(input) and .stream(input) API.",
          "ChatPromptTemplate keeps system instructions separate from dynamic {variables}.",
          "Standardized message classes (HumanMessage, AIMessage) work across providers."
        ],
        installCmd: "npm install @langchain/langgraph @langchain/core @langchain/openai",
        labSteps: [
          "Install the LangGraph.js and LangChain core packages.",
          "Build a ticket-classifier chain using ChatPromptTemplate.pipe(ChatOpenAI).",
          "Test both .invoke() and .stream() on sample support tickets."
        ],
        filename: "src/langgraph-core.ts",
        code: `import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";

const model = new ChatOpenAI({ model: "gpt-4o-mini", temperature: 0 });
const prompt = ChatPromptTemplate.fromMessages([
  ["system", "Classify this support ticket into exactly one word: billing, technical, or general."],
  ["human", "{ticket}"],
]);

const chain = prompt.pipe(model);
const res = await chain.invoke({ ticket: "I was charged twice for my subscription." });
console.log("Category:", res.content);`,
        pitfalls: [
          "Mixing incompatible versions of @langchain/core and @langchain/langgraph—keep both updated together."
        ],
        selfCheck:
          "Run your classifier chain on 5 different tickets and verify consistent single-word categories.",
        resources: [
          { label: "LangGraph.js Docs", url: "https://langchain-ai.github.io/langgraphjs/" }
        ]
      },
      {
        id: "p5-d64-66",
        days: "D64–D66 (6 hrs)",
        theory: "2h: Graph State, Nodes & Edges",
        coding: "4h: Build TypeScript StateGraph workflow",
        isProject: false,
        mentalModel:
          "A StateGraph is a shared state object passed from node to node. Each node is a pure-ish TypeScript function that reads the current state and returns only the fields it wants to update.",
        summary:
          "Define a typed graph state using Annotation.Root, create processing nodes, connect them with edges, and compile your first StateGraph.",
        points: [
          "Annotation.Root defines both the TypeScript types and reducer functions (e.g., appending to messages[]).",
          "Nodes return partial state updates (e.g., { category: 'billing' }), not the entire state.",
          "Always connect __start__ -> firstNode and lastNode -> __end__ before calling .compile()."
        ],
        installCmd: "npx tsx src/state-graph.ts",
        labSteps: [
          "Define AgentState with Annotation.Root.",
          "Implement classifyNode and draftNode.",
          "Compile and invoke the graph with an initial ticket string."
        ],
        filename: "src/state-graph.ts",
        code: `import { StateGraph, Annotation } from "@langchain/langgraph";

const AgentState = Annotation.Root({
  ticket: Annotation<string>(),
  category: Annotation<string>(),
  reply: Annotation<string>(),
});

async function classifyNode(state: typeof AgentState.State) {
  const isBilling = state.ticket.toLowerCase().includes("refund");
  return { category: isBilling ? "billing" : "technical" };
}

async function draftNode(state: typeof AgentState.State) {
  return { reply: \`Routed to \${state.category} team for ticket: \${state.ticket}\` };
}

const graph = new StateGraph(AgentState)
  .addNode("classify", classifyNode)
  .addNode("draft", draftNode)
  .addEdge("__start__", "classify")
  .addEdge("classify", "draft")
  .addEdge("draft", "__end__")
  .compile();

const result = await graph.invoke({ ticket: "Need a refund for order #104" });
console.log(result);`,
        pitfalls: [
          "Forgetting to call .compile() on the StateGraph before invoking it."
        ],
        selfCheck:
          "Add a messages array field with a concat reducer to AgentState and verify each node appends to it.",
        resources: [
          { label: "LangGraph.js StateGraph Guide", url: "https://langchain-ai.github.io/langgraphjs/concepts/low_level/" }
        ]
      },
      {
        id: "p5-d67-69",
        days: "D67–D69 (6 hrs)",
        theory: "2h: Conditional Routing & Loops",
        coding: "4h: Route search, DB, and direct reply paths",
        isProject: false,
        mentalModel:
          "Conditional edges turn a linear pipeline into an intelligent agent: after classifying or running a tool, a router function inspects the state and decides which node to visit next (or whether to finish at __end__).",
        summary:
          "Use addConditionalEdges() to dynamically branch between billing lookups, docs search, and direct replies.",
        points: [
          "A router function takes state and returns the string name of the next node.",
          "Always include a step counter / maxIterations guard if your graph has a retry loop.",
          "Explicitly map possible return strings in addConditionalEdges for clarity and type safety."
        ],
        installCmd: "npx tsx src/conditional-routing.ts",
        labSteps: [
          "Write routeByCategory(state) returning 'billingLookup', 'docsSearch', or 'directReply'.",
          "Wire addConditionalEdges('classify', routeByCategory, {...}).",
          "Test 3 different inputs to verify each branch executes."
        ],
        filename: "src/conditional-routing.ts",
        code: `function routeByCategory(state: { category: string }) {
  if (state.category === "billing") return "billingLookup";
  if (state.category === "technical") return "docsSearch";
  return "directReply";
}

// Inside your StateGraph builder:
// workflow.addConditionalEdges("classify", routeByCategory, {
//   billingLookup: "billingLookup",
//   docsSearch: "docsSearch",
//   directReply: "directReply",
// });`,
        pitfalls: [
          "Creating an agent loop without a maxIterations state counter can spin forever."
        ],
        selfCheck:
          "Trace what happens when routeByCategory returns a node name that loops back to 'classify'.",
        resources: [
          { label: "Conditional Edges Reference", url: "https://langchain-ai.github.io/langgraphjs/how-tos/branching/" }
        ]
      },
      {
        id: "p5-d70-72",
        days: "D70–D72 (6 hrs)",
        theory: "2h: Checkpointing & Human-in-the-Loop",
        coding: "4h: Pause agent for refund approval",
        isProject: false,
        mentalModel:
          "You should never let an autonomous agent issue a $500 refund without human sign-off. With a Checkpointer + interrupt(), LangGraph freezes the entire graph state to memory/DB, returns the approval request to your UI, and resumes from the exact line when the human clicks 'Approve'.",
        summary:
          "Implement Human-in-the-Loop (HITL) approval using MemorySaver, interrupt(), and Command({ resume }).",
        points: [
          "A checkpointer (MemorySaver in dev, PostgresSaver in prod) is mandatory for interrupt().",
          "Pass { configurable: { thread_id: 'ord-123' } } on both the initial invoke and the resume invoke.",
          "Check initialOutput.__interrupt__ to detect when the graph paused for human review."
        ],
        installCmd: "npx tsx src/hitl-refund.ts",
        labSteps: [
          "Compile your graph with { checkpointer: new MemorySaver() }.",
          "Call interrupt({ action: 'approve_refund', amount }) inside humanApproval.",
          "Resume the paused thread using new Command({ resume: true })."
        ],
        filename: "src/hitl-refund.ts",
        code: `import { StateGraph, Annotation, interrupt, Command } from "@langchain/langgraph";
import { MemorySaver } from "@langchain/langgraph-checkpoint";

const GraphState = Annotation.Root({
  orderId: Annotation<string>(),
  refundAmount: Annotation<number>(),
  approved: Annotation<boolean | null>(),
});

async function humanApproval(state: typeof GraphState.State) {
  const decision = interrupt({
    action: "approve_refund",
    orderId: state.orderId,
    amount: state.refundAmount,
  });
  return { approved: decision === true };
}

const checkpointer = new MemorySaver();
const graph = new StateGraph(GraphState)
  .addNode("humanApproval", humanApproval)
  .addEdge("__start__", "humanApproval")
  .addEdge("humanApproval", "__end__")
  .compile({ checkpointer });

// 1. Run until interrupt:
// const paused = await graph.invoke({ orderId: "ORD-99", refundAmount: 150 }, { configurable: { thread_id: "t1" } });
// 2. Resume with human approval:
// const done = await graph.invoke(new Command({ resume: true }), { configurable: { thread_id: "t1" } });`,
        pitfalls: [
          "Using a different thread_id when resuming will start a brand-new graph instead of resuming the paused one."
        ],
        selfCheck:
          "Verify that resuming with Command({ resume: false }) sets state.approved to false and skips processing.",
        resources: [
          { label: "LangGraph.js Human-in-the-Loop", url: "https://langchain-ai.github.io/langgraphjs/concepts/human_in_the_loop/" }
        ]
      },
      {
        id: "p5-d73-75",
        days: "D73–D75 (6 hrs)",
        theory: "2h: Multi-Agent Handoffs",
        coding: "4h Project: Customer Support Triage Agent",
        isProject: true,
        mentalModel:
          "Instead of one giant prompt trying to do everything, a Supervisor node routes tickets to specialized sub-agents (BillingAgent, TechAgent) using Command({ goto: ... }), keeping each agent's prompt and tools clean.",
        summary:
          "Ship your Phase 5 Project: a multi-agent Customer Support Triage system with supervisor handoffs, knowledge lookup, and human refund approval.",
        points: [
          "Return new Command({ goto: 'billingAgent' }) to hand off control dynamically.",
          "Persist thread state across Next.js API calls with a consistent thread_id.",
          "Surface __interrupt__ approval cards in your UI."
        ],
        installCmd: "npx tsx src/triage-handoff.ts",
        labSteps: [
          "Build supervisorNode, billingAgent, and techAgent nodes.",
          "Connect humanApproval inside billingAgent for refunds over $50.",
          "Test an end-to-end support ticket from triage to resolution."
        ],
        filename: "src/triage-handoff.ts",
        code: `import { Command } from "@langchain/langgraph";

async function supervisorNode(state: { needsRefund: boolean }) {
  if (state.needsRefund) {
    return new Command({ goto: "billingAgent" });
  }
  return new Command({ goto: "techAgent" });
}`,
        pitfalls: [
          "Make sure every node listed in ends: ['billingAgent', 'techAgent'] is registered on the StateGraph."
        ],
        selfCheck:
          "Phase 5 Check: Does your triage agent route technical questions automatically while pausing refund requests for human approval?",
        resources: [
          { label: "Multi-Agent Systems in LangGraph.js", url: "https://langchain-ai.github.io/langgraphjs/concepts/multi_agent/" }
        ]
      }
    ]
  },
  {
    id: 6,
    title: "Phase 6: Model Context Protocol (Days 76–90 | 30 Hours)",
    tag: "Days 76–90 • 30 Hrs",
    amber: true,
    overview:
      "MCP is the 'USB-C port for AI'—an open standard that lets you write a tool server once in TypeScript and plug it into any AI IDE (Cursor, Antigravity, VS Code, Claude Desktop) without rewriting custom integrations for each app.",
    stack: ["@modelcontextprotocol/server", "zod", "stdio transport", "MCP Inspector"],
    lessons: [
      {
        id: "p6-d76-79",
        days: "D76–D79 (8 hrs)",
        theory: "2h40m: MCP Host, Client & Server Specs",
        coding: "5h20m: Protocol & stdio transport setup",
        isProject: false,
        mentalModel:
          "MCP separates the Host (the AI IDE or desktop app), the Client (the protocol connector inside the host), and the Server (your lightweight TypeScript process exposing tools and data over JSON-RPC 2.0).",
        summary:
          "Understand the MCP architecture, its 3 primitives (Tools, Resources, Prompts), and bootstrap your first stdio TypeScript server.",
        points: [
          "Tools: Model-controlled actions (like API calls or file writes).",
          "Resources: App-controlled read-only data (like logs or DB schemas).",
          "stdio transport: The host spawns your Node script and talks over stdin/stdout."
        ],
        installCmd: "npm install @modelcontextprotocol/server zod",
        labSteps: [
          "Create a new TypeScript project and install @modelcontextprotocol/server and zod.",
          "Initialize McpServer({ name, version }) and call serveStdio(server).",
          "Build with tsc so dist/index.js is ready to execute."
        ],
        filename: "src/mcp-hello.ts",
        code: `import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

const server = new McpServer({
  name: "hello-mcp-server",
  version: "1.0.0",
});

// Listen for JSON-RPC messages over stdin/stdout
serveStdio(server);`,
        pitfalls: [
          "CRITICAL: Never use console.log() in a stdio MCP server—stdout is reserved for JSON-RPC protocol messages! Use console.error() for debug logs."
        ],
        selfCheck:
          "Explain the difference between an MCP Tool and an MCP Resource, and why console.log() breaks stdio servers.",
        resources: [
          { label: "Model Context Protocol Docs", url: "https://modelcontextprotocol.io/introduction" },
          { label: "MCP TypeScript SDK", url: "https://github.com/modelcontextprotocol/typescript-sdk" }
        ]
      },
      {
        id: "p6-d80-83",
        days: "D80–D83 (8 hrs)",
        theory: "2h40m: Server SDK & Schemas",
        coding: "5h20m: Build TypeScript MCP resources & tools",
        isProject: false,
        mentalModel:
          "Registering an MCP tool feels just like defining a Zod tool in Phase 4—you provide a name, a description, a Zod inputSchema, and an async handler that returns { content: [{ type: 'text', text: '...' }] }.",
        summary:
          "Register Zod-validated MCP tools on your McpServer instance and handle external API calls cleanly.",
        points: [
          "Use server.registerTool(name, { description, inputSchema }, handler).",
          "Always return an object with a content array of typed blocks ({ type: 'text', text }).",
          "Use .describe() on Zod fields so any connected AI client knows how to fill them."
        ],
        installCmd: "npm run build",
        labSteps: [
          "Register a 'get-forecast' tool with a Zod city parameter.",
          "Add a second tool that queries a local JSON file or public API.",
          "Compile with tsc and verify zero TypeScript errors."
        ],
        filename: "src/mcp-tools.ts",
        code: `import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod";

const server = new McpServer({
  name: "dev-tools-mcp",
  version: "1.0.0",
});

server.registerTool(
  "get-forecast",
  {
    description: "Get the weather forecast for a specified city",
    inputSchema: z.object({
      city: z.string().describe("The name of the city"),
    }),
  },
  async ({ city }) => ({
    content: [
      { type: "text", text: \`The weather in \${city} is currently sunny and 22°C.\` },
    ],
  })
);

serveStdio(server);`,
        pitfalls: [
          "Returning a plain string instead of { content: [{ type: 'text', text }] } violates the MCP response spec."
        ],
        selfCheck:
          "Confirm your TypeScript server compiles cleanly to dist/mcp-tools.js.",
        resources: [
          { label: "Build an MCP Server Guide", url: "https://modelcontextprotocol.io/quickstart/server" }
        ]
      },
      {
        id: "p6-d84-87",
        days: "D84–D87 (8 hrs)",
        theory: "2h40m: Client Wiring & Config",
        coding: "5h20m: Connect MCP server to local AI IDE",
        isProject: false,
        mentalModel:
          "Before wiring your server into an AI IDE, debug it with the official MCP Inspector—a web UI that lists your tools and lets you invoke them with test JSON payloads.",
        summary:
          "Test your MCP server with the MCP Inspector and configure your local AI IDE to launch and use your custom tools.",
        points: [
          "Run npx @modelcontextprotocol/inspector node dist/mcp-tools.js to test interactively.",
          "Use absolute paths in your mcpServers JSON config.",
          "Pass secrets like GITHUB_TOKEN via the config's env object rather than hardcoding."
        ],
        installCmd: "npx @modelcontextprotocol/inspector node dist/mcp-tools.js",
        labSteps: [
          "Launch the MCP Inspector and invoke your get-forecast tool.",
          "Add your server entry to your AI IDE's mcpServers configuration.",
          "Ask your AI IDE to call your custom tool in a live chat."
        ],
        filename: "mcp-config.json",
        code: `{
  "mcpServers": {
    "dev-tools": {
      "command": "node",
      "args": ["d:/LearnAI/mcp-server/dist/mcp-tools.js"],
      "env": {
        "GITHUB_TOKEN": "ghp_your_token_here"
      }
    }
  }
}`,
        pitfalls: [
          "Using relative paths in args[] often fails because the IDE spawns Node from a different working directory."
        ],
        selfCheck:
          "See your custom tool appear in the MCP Inspector and execute successfully from your AI IDE.",
        resources: [
          { label: "MCP Inspector Tool", url: "https://modelcontextprotocol.io/docs/tools/inspector" }
        ]
      },
      {
        id: "p6-d88-90",
        days: "D88–D90 (6 hrs)",
        theory: "2h: MCP Security & Scoping",
        coding: "4h Project: Ship GitHub & local file MCP server",
        isProject: true,
        mentalModel:
          "An MCP server gives an AI model direct access to your filesystem and external APIs. Path-traversal guards (assertSafePath) and strict Zod validation ensure the model can never read ~/.ssh or escape your project folder.",
        summary:
          "Ship your Day 90 Capstone Project: a secure custom GitHub & local workspace MCP server with path-traversal protection and full IDE integration.",
        points: [
          "Resolve all requested paths against an allowed workspaceRoot and verify prefix containment.",
          "Return structured { isError: true, content: [...] } when an action is denied or fails.",
          "Day 90 Complete: You have shipped 5 production AI projects across 180 hours!"
        ],
        installCmd: "npm run build && npx @modelcontextprotocol/inspector node dist/index.js",
        labSteps: [
          "Implement assertSafePath(workspaceRoot, requestedPath) to block '../' escapes.",
          "Expose a safe file-reader tool and a GitHub issue-summary tool.",
          "Test both valid paths and a '../../etc/passwd' attack in the Inspector."
        ],
        filename: "src/safe-path.ts",
        code: `import path from "node:path";

export function assertSafePath(workspaceRoot: string, requestedPath: string): string {
  const resolvedRoot = path.resolve(workspaceRoot);
  const resolvedTarget = path.resolve(resolvedRoot, requestedPath);

  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(resolvedRoot + path.sep)
  ) {
    throw new Error("Access denied: path escapes workspace root.");
  }
  return resolvedTarget;
}`,
        pitfalls: [
          "Checking string.includes('..') is not enough—always use path.resolve() and verify the resolved prefix."
        ],
        selfCheck:
          "Final Capstone Check: Verify '../../secret.txt' is rejected by assertSafePath() while valid workspace files succeed.",
        resources: [
          { label: "MCP Security Best Practices", url: "https://modelcontextprotocol.io/specification/draft/basic/security_best_practices" }
        ]
      }
    ]
  }
];

// State & DOM References
const STORAGE_KEY = "learnai_90day_completed_v1";
let completedIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"));
let activeFilter = "all";

const curriculumContainer = document.getElementById("curriculum-container");
const filterTabs = document.querySelectorAll(".filter-tab");
const roadmapCards = document.querySelectorAll(".phase-overview-card");
const progressLabel = document.getElementById("progress-label");
const progressFill = document.getElementById("progress-fill");

// Modal Elements
const modal = document.getElementById("lesson-modal");
const modalEyebrow = document.getElementById("modal-eyebrow");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const modalClose = document.getElementById("modal-close");

function getTotalLessonCount() {
  return PHASES.reduce((acc, p) => acc + p.lessons.length, 0);
}

function updateProgressUI() {
  const total = getTotalLessonCount();
  const done = completedIds.size;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  progressLabel.textContent = `${done} / ${total} Done`;
  progressFill.style.width = `${pct}%`;
}

function toggleLessonComplete(lessonId) {
  if (completedIds.has(lessonId)) {
    completedIds.delete(lessonId);
  } else {
    completedIds.add(lessonId);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...completedIds]));
  updateProgressUI();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function openLessonModal(phaseTitle, lesson) {
  modalEyebrow.textContent = `${phaseTitle.split(":")[0]} • ${lesson.days}`;
  modalTitle.textContent = lesson.coding.replace(/^\d+h(\d+m)?\s*(Project)?:\s*/i, "");

  const pointsHtml = lesson.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("");
  const labStepsHtml = (lesson.labSteps || []).map((st) => `<li>${escapeHtml(st)}</li>`).join("");
  const pitfallsHtml = (lesson.pitfalls || []).map((pf) => `<li>${escapeHtml(pf)}</li>`).join("");
  const resourcesHtml = lesson.resources
    .map(
      (r) =>
        `<a class="resource-chip" href="${r.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)} ↗</a>`
    )
    .join("");

  modalBody.innerHTML = `
    <div>
      <div class="lesson-section-title">Mental Model • Why This Matters</div>
      <div class="lesson-mental-model">
        <p>${escapeHtml(lesson.mentalModel)}</p>
      </div>
    </div>

    <div>
      <div class="lesson-section-title">Minutes 00–40 • Concept &amp; Architecture (${escapeHtml(lesson.theory)})</div>
      <div class="lesson-theory-box">
        <p>${escapeHtml(lesson.summary)}</p>
        <ul class="lesson-points">${pointsHtml}</ul>
      </div>
    </div>

    <div>
      <div class="lesson-section-title">Minutes 41–120 • Hands-On TypeScript Lab (${escapeHtml(lesson.coding)})</div>
      ${lesson.installCmd ? `<div class="install-cmd">$ ${escapeHtml(lesson.installCmd)}</div>` : ""}
      ${labStepsHtml ? `<ol class="lesson-points" style="margin-bottom:14px;">${labStepsHtml}</ol>` : ""}
      <div class="code-block-wrap">
        <div class="code-block-header">
          <span>${escapeHtml(lesson.filename)}</span>
          <button class="copy-btn" id="copy-code-btn">Copy Code</button>
        </div>
        <pre class="code-content"><code>${escapeHtml(lesson.code)}</code></pre>
      </div>
    </div>

    <div class="lesson-grid-2">
      <div class="callout-box callout-warn">
        <strong>Common Pitfalls to Avoid</strong>
        <ul>${pitfallsHtml}</ul>
      </div>
      <div class="callout-box callout-check">
        <strong>Self-Check Before Moving On</strong>
        <p style="margin-top:6px;">${escapeHtml(lesson.selfCheck)}</p>
      </div>
    </div>

    <div>
      <div class="lesson-section-title">Official Developer Documentation</div>
      <div class="resource-list">${resourcesHtml}</div>
    </div>
  `;

  const copyBtn = document.getElementById("copy-code-btn");
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(lesson.code);
      copyBtn.textContent = "Copied!";
      setTimeout(() => (copyBtn.textContent = "Copy Code"), 1600);
    } catch {
      copyBtn.textContent = "Copy failed";
    }
  });

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeLessonModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function renderCurriculum() {
  const visiblePhases =
    activeFilter === "all"
      ? PHASES
      : PHASES.filter((p) => String(p.id) === String(activeFilter));

  curriculumContainer.innerHTML = "";

  visiblePhases.forEach((phase) => {
    const block = document.createElement("div");
    block.className = "phase-block";

    const techPillsHtml = (phase.stack || [])
      .map((t) => `<span class="tech-pill">${escapeHtml(t)}</span>`)
      .join("");

    const rowsHtml = phase.lessons
      .map((lesson) => {
        const checked = completedIds.has(lesson.id) ? "checked" : "";
        const rowClass = lesson.isProject ? "lesson-row is-project" : "lesson-row";
        return `
          <tr class="${rowClass}">
            <td class="check-wrap">
              <input type="checkbox" class="lesson-check" data-id="${lesson.id}" ${checked} aria-label="Mark ${lesson.days} done" />
            </td>
            <td class="day-badge">${escapeHtml(lesson.days)}</td>
            <td>${escapeHtml(lesson.theory)}</td>
            <td><strong>${escapeHtml(lesson.coding)}</strong></td>
            <td style="text-align:right;">
              <button class="btn-lesson" data-phase-id="${phase.id}" data-lesson-id="${lesson.id}">
                Open Lesson
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    block.innerHTML = `
      <div class="phase-block-header">
        <h3 class="phase-block-title">${escapeHtml(phase.title)}</h3>
        <span class="phase-tag ${phase.amber ? "amber" : ""}">${escapeHtml(phase.tag)}</span>
      </div>
      <div class="phase-intro-box">
        <p>${escapeHtml(phase.overview)}</p>
        <div class="phase-tech-row">${techPillsHtml}</div>
      </div>
      <div class="lesson-table-wrap">
        <table class="lesson-table">
          <thead>
            <tr>
              <th style="width:48px; text-align:center;">Done</th>
              <th>Days (Hours)</th>
              <th>Session 1: 40m Theory</th>
              <th>Session 2: 1h 20m Coding</th>
              <th style="text-align:right;">Lesson</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;

    curriculumContainer.appendChild(block);
  });

  // Bind checkboxes and lesson buttons
  curriculumContainer.querySelectorAll(".lesson-check").forEach((cb) => {
    cb.addEventListener("change", (e) => toggleLessonComplete(e.target.dataset.id));
  });

  curriculumContainer.querySelectorAll(".btn-lesson").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pId = Number(btn.dataset.phaseId);
      const lId = btn.dataset.lessonId;
      const phase = PHASES.find((p) => p.id === pId);
      const lesson = phase?.lessons.find((l) => l.id === lId);
      if (phase && lesson) openLessonModal(phase.title, lesson);
    });
  });
}

function setFilter(filterValue) {
  activeFilter = filterValue;
  filterTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.filter === filterValue);
  });
  roadmapCards.forEach((card) => {
    card.classList.toggle("active", card.dataset.phase === filterValue);
  });
  renderCurriculum();
}

// Filter & Roadmap Card Events
filterTabs.forEach((tab) => {
  tab.addEventListener("click", () => setFilter(tab.dataset.filter));
});

roadmapCards.forEach((card) => {
  card.addEventListener("click", () => {
    const phaseId = card.dataset.phase;
    setFilter(activeFilter === phaseId ? "all" : phaseId);
    document.getElementById("curriculum").scrollIntoView({ behavior: "smooth" });
  });
});

// Modal Events
modalClose.addEventListener("click", closeLessonModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeLessonModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal.classList.contains("open")) closeLessonModal();
});

// 2-Hour Study Timer Widget
const timerDisplay = document.getElementById("timer-display");
const timerDesc = document.getElementById("timer-desc");
const timerToggle = document.getElementById("timer-toggle");
const timerReset = document.getElementById("timer-reset");
const timerModeBtns = document.querySelectorAll(".timer-mode-btn");

let timerMode = "theory"; // 'theory' = 40m, 'coding' = 80m
let remainingSeconds = 40 * 60;
let timerInterval = null;

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function resetTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  remainingSeconds = timerMode === "theory" ? 40 * 60 : 80 * 60;
  timerDisplay.textContent = formatTimer(remainingSeconds);
  timerToggle.textContent = "Start Session";
  timerDesc.textContent =
    timerMode === "theory"
      ? "Minutes 00–40: Read official specs & architecture patterns"
      : "Minutes 41–120: Write TypeScript code & build phase projects";
}

timerModeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    timerMode = btn.dataset.mode;
    timerModeBtns.forEach((b) => b.classList.toggle("active", b === btn));
    resetTimer();
  });
});

timerToggle.addEventListener("click", () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerToggle.textContent = "Resume Session";
  } else {
    timerToggle.textContent = "Pause Session";
    timerInterval = setInterval(() => {
      if (remainingSeconds <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        timerToggle.textContent = "Completed!";
        return;
      }
      remainingSeconds -= 1;
      timerDisplay.textContent = formatTimer(remainingSeconds);
    }, 1000);
  }
});

timerReset.addEventListener("click", resetTimer);

// Initial Render
updateProgressUI();
renderCurriculum();
