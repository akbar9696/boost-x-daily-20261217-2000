// Honeybee Rabbit Wave — validates the POSTS.json handed in for this entry.
// Rules enforced here mirror the bounty text: at most four post addresses,
// every one from the same public X account, that account never the house
// account, and no status id repeated. Standard library only, no network.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Parsed = { handle: string; id: bigint; url: string };

const ADDRESS = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?$/;

function parseAddress(raw: unknown, index: number): Parsed {
  if (typeof raw !== "string") {
    throw new Error(`posts[${index}] is not a string`);
  }
  const match = ADDRESS.exec(raw.trim());
  if (!match) {
    throw new Error(`posts[${index}] is not an x.com status address: ${raw}`);
  }
  return { handle: match[1].toLowerCase(), id: BigInt(match[2]), url: raw.trim() };
}

function validate(list: unknown): Parsed[] {
  if (!Array.isArray(list)) throw new Error("POSTS.json: posts must be an array");
  if (list.length === 0) throw new Error("POSTS.json: at least one post is required");
  if (list.length > 4) throw new Error(`POSTS.json: ${list.length} posts, at most 4 allowed`);
  const parsed = list.map(parseAddress);
  const handles = new Set(parsed.map((p) => p.handle));
  if (handles.size > 1) {
    throw new Error(`POSTS.json: posts span several accounts: ${[...handles].join(", ")}`);
  }
  if (handles.has("makefunai")) {
    throw new Error("POSTS.json: the house account cannot be the entrant");
  }
  const seen = new Set<string>();
  for (const p of parsed) {
    const key = p.id.toString();
    if (seen.has(key)) throw new Error(`POSTS.json: status ${key} named twice`);
    seen.add(key);
  }
  return parsed;
}

function main(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? ".";
  const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
  const doc = JSON.parse(raw) as { posts?: unknown };
  const posts = validate(doc.posts);
  const ordered = [...posts].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, "POSTS.json"),
    JSON.stringify({ posts: ordered.map((p) => p.url) }, null, 2) + "\n",
  );
  const who = ordered.length ? `@${ordered[0].handle}` : "no posts yet";
  console.log(`ok: ${ordered.length} post(s) from ${who}`);
  for (const p of ordered) console.log(`  ${p.id} ${p.url}`);
}

main();
