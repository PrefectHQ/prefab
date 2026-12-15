/**
 * Every <ComponentPreview json={{...}}> in docs/**.mdx, named by its page and the heading above it,
 * so a preview keeps its name when others are added before it.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface Preview {
  /** e.g. `components/card/basic-usage`, `-2`, `-3`… when one heading holds several. */
  name: string;
  /** The preview's JSON, as the docs pass it to `mountPreview`. */
  json: string;
  /** The `height` prop, if the docs give one. */
  height?: number;
}

const DOCS = path.resolve(import.meta.dirname, "../../docs");

function mdxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === "snippets" ? [] : mdxFiles(full);
    return entry.name.endsWith(".mdx") ? [full] : [];
  });
}

/** The end of the JSON object starting at `start` (a `{`), skipping braces inside strings. */
function objectEnd(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  throw new Error(`unbalanced JSON at ${start}`);
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function loadPreviews(): Preview[] {
  const previews: Preview[] = [];
  for (const file of mdxFiles(DOCS).sort()) {
    const page = path.relative(DOCS, file).replace(/\.mdx$/, "");
    const text = readFileSync(file, "utf8");
    const seen = new Map<string, number>();
    const marker = /^(#{2,4})\s+(.+)$|<ComponentPreview\b/gm;
    let heading = "top";
    for (let m = marker.exec(text); m; m = marker.exec(text)) {
      if (m[1]) {
        heading = slug(m[2]) || "top";
        continue;
      }
      const tagEnd = text.indexOf(">", m.index);
      const jsonAt = text.indexOf("json={", m.index);
      if (jsonAt < 0 || jsonAt > tagEnd + 50_000) continue;
      const start = jsonAt + "json={".length;
      const end = objectEnd(text, start);
      const json = text.slice(start, end);
      JSON.parse(json); // fail loudly on anything the extractor got wrong
      const rest = text.slice(end, end + 2000);
      const height = /^[^>]*?\bheight=\{?"?(\d+)/.exec(rest)?.[1];
      const n = (seen.get(heading) ?? 0) + 1;
      seen.set(heading, n);
      previews.push({
        name: `${page}/${heading}${n > 1 ? `-${n}` : ""}`,
        json,
        height: height ? Number(height) : undefined,
      });
    }
  }
  return previews;
}
