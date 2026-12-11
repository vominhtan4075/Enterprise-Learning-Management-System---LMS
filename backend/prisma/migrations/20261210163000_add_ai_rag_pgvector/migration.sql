-- Enable pgvector extension (requires pgvector/pgvector:pg16)
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateEnum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ChatRole') THEN
    CREATE TYPE "ChatRole" AS ENUM ('USER', 'ASSISTANT');
  END IF;
END $$;

-- CreateTable: document_chunks
CREATE TABLE IF NOT EXISTS "document_chunks" (
    "id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "module_id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "heading" TEXT,
    "content" TEXT NOT NULL,
    "content_hash" TEXT NOT NULL,
    "token_count" INTEGER NOT NULL DEFAULT 0,
    "embedding" vector(768),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ai_chat_sessions
CREATE TABLE IF NOT EXISTS "ai_chat_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "course_id" TEXT,
    "lesson_id" TEXT,
    "title" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "ai_chat_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ai_chat_messages
CREATE TABLE IF NOT EXISTS "ai_chat_messages" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "role" "ChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "citations" JSONB,
    "latency_ms" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndexes
CREATE UNIQUE INDEX IF NOT EXISTS "document_chunks_lesson_id_chunk_index_key"
  ON "document_chunks"("lesson_id", "chunk_index");

CREATE INDEX IF NOT EXISTS "document_chunks_lesson_id_idx"
  ON "document_chunks"("lesson_id");

CREATE INDEX IF NOT EXISTS "document_chunks_course_id_idx"
  ON "document_chunks"("course_id");

CREATE INDEX IF NOT EXISTS "idx_document_chunks_embedding_hnsw"
  ON "document_chunks" USING hnsw ("embedding" vector_cosine_ops);

CREATE INDEX IF NOT EXISTS "ai_chat_sessions_user_id_updated_at_idx"
  ON "ai_chat_sessions"("user_id", "updated_at");

CREATE INDEX IF NOT EXISTS "ai_chat_messages_session_id_created_at_idx"
  ON "ai_chat_messages"("session_id", "created_at");

-- AddForeignKeys
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'document_chunks_lesson_id_fkey'
  ) THEN
    ALTER TABLE "document_chunks"
      ADD CONSTRAINT "document_chunks_lesson_id_fkey"
      FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ai_chat_sessions_user_id_fkey'
  ) THEN
    ALTER TABLE "ai_chat_sessions"
      ADD CONSTRAINT "ai_chat_sessions_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ai_chat_messages_session_id_fkey'
  ) THEN
    ALTER TABLE "ai_chat_messages"
      ADD CONSTRAINT "ai_chat_messages_session_id_fkey"
      FOREIGN KEY ("session_id") REFERENCES "ai_chat_sessions"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
