import "server-only";
import { drizzle } from "drizzle-orm/d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import * as schema from "./schema";

/**
 * The D1 binding is the only database entry point. There is deliberately no
 * connection-string fallback: a missing binding is a configuration error, not
 * a reason to silently switch to a local file or an in-memory store.
 */
export async function getDb() {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.DB) {
    throw new Error("Cloudflare D1 binding `DB` is not available.");
  }
  return drizzle(env.DB, { schema });
}

export async function getEnv(): Promise<CloudflareEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env;
}

export type Database = Awaited<ReturnType<typeof getDb>>;
