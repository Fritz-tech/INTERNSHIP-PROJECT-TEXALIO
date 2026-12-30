/**
 * Adds the saved AI chat tables. Only creates what is missing, so it is safe to
 * run more than once, and it never touches existing tables or rows.
 *
 *   node server/db/add-ai-history.js
 */
import { pool } from "./client.js";

const STATEMENTS = [
  `CREATE EXTENSION IF NOT EXISTS vector`,
  `CREATE TABLE IF NOT EXISTS "ai_conversation" (
    "id" text PRIMARY KEY,
    "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "title" text NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "ai_conversation_user_idx" ON "ai_conversation" ("user_id", "updated_at")`,
  `CREATE TABLE IF NOT EXISTS "ai_message" (
    "id" text PRIMARY KEY,
    "conversation_id" text NOT NULL REFERENCES "ai_conversation"("id") ON DELETE CASCADE,
    "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "role" text NOT NULL,
    "text" text NOT NULL,
    "mode" text NOT NULL,
    "media" jsonb,
    "embedding" vector(768),
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "ai_message_conversation_idx" ON "ai_message" ("conversation_id", "created_at")`,
  `CREATE INDEX IF NOT EXISTS "ai_message_user_idx" ON "ai_message" ("user_id")`,
];

try {
  for (const statement of STATEMENTS) await pool.query(statement);
  console.log("AI chat tables are ready.");
} catch (error) {
  console.error("Could not add AI chat tables:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
