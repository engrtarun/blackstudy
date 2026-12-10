import { execFileSync } from "node:child_process";
import { pbkdf2Sync, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Local D1 helpers shared by the e2e suites. The SQL is always written to a
 * temp file: passing it through `--command` breaks on Windows, where
 * `shell: true` lets cmd parse pipes and base64 blobs as commands.
 */
export function runLocalD1(sql: string) {
  // mkdtempSync claims an exclusive directory (O_EXCL) instead of picking a
  // file name up front, so nothing can pre-plant the path we write to.
  const dir = mkdtempSync(join(tmpdir(), "blackstudy-e2e-"));
  const file = join(dir, "query.sql");
  writeFileSync(file, sql, "utf8");
  const sleepSync = (ms: number) => {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  };
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        execFileSync(
          "bunx",
          ["wrangler", "d1", "execute", "blackstudy", "--local", "--file", file],
          {
            shell: process.platform === "win32",
            stdio: "pipe",
            // Two Playwright workers seed the same local D1 file. Without a
            // timeout a SQLite busy wait can block the event loop forever and
            // the test timeout never fires; bound each attempt and back off.
            timeout: 120_000,
            killSignal: "SIGKILL",
          },
        );
        return;
      } catch (err) {
        if (attempt === 2) throw err;
        sleepSync(1_000 * (attempt + 1));
      }
    }
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Temp cleanup is best-effort.
    }
  }
}

export function sqlLiteral(value: string | null) {
  if (value === null) return "NULL";
  return `'${value.replaceAll("'", "''")}'`;
}

export function hashLocalPassword(password: string) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, 100_000, 32, "sha256");
  return `pbkdf2_sha256$100000$${salt.toString("hex")}$${hash.toString("hex")}`;
}

/** Creates a signed-in-able member with a password. Returns the new user id. */
export function seedLocalVerifiedUser({
  name,
  username,
  email,
  phone,
  password,
}: {
  name: string;
  username: string;
  email: string;
  phone: string | null;
  password: string;
}): string {
  const now = new Date().toISOString();
  const id = randomUUID();
  const passwordHash = hashLocalPassword(password);
  const sql = `INSERT INTO users (id, name, username, email, phone, password_hash, role, created_at, updated_at) VALUES (${sqlLiteral(id)}, ${sqlLiteral(name)}, ${sqlLiteral(username)}, ${sqlLiteral(email)}, ${sqlLiteral(phone)}, ${sqlLiteral(passwordHash)}, 'member', ${sqlLiteral(now)}, ${sqlLiteral(now)});`;
  runLocalD1(sql);
  return id;
}
