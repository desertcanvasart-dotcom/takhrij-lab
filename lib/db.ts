import postgres from "postgres";

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export const sql =
  globalForDb.sql ??
  postgres(process.env.DATABASE_URL!, {
    max: 5,
    prepare: false, // متوافق مع Supabase transaction pooler
    connection: { search_path: "takhrij,public" },
  });

if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;
