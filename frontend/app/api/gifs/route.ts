import { NextResponse, type NextRequest } from "next/server";

/**
 * GIF search proxy for KLIPY (https://docs.klipy.com). The API key stays on the server:
 * set KLIPY_API_KEY in Vercel's environment variables. Without it this returns 503 and
 * the picker explains that GIFs aren't switched on.
 *
 * Results are reduced to what the picker needs: a small preview and a full-size file.
 */

const API = "https://api.klipy.com/api/v1";
const SIZES_PREVIEW = ["sm", "xs", "md", "hd"];
const SIZES_FULL = ["md", "hd", "sm", "xs"];
const FORMATS_PREVIEW = ["webp", "gif"];
const FORMATS_FULL = ["webp", "gif"];

type Json = Record<string, unknown>;
interface Media {
  url: string;
  width: number;
  height: number;
}

function pick(files: unknown, sizes: string[], formats: string[]): Media | null {
  if (!files || typeof files !== "object") return null;
  for (const size of sizes) {
    const bySize = (files as Json)[size];
    if (!bySize || typeof bySize !== "object") continue;
    for (const fmt of formats) {
      const f = (bySize as Json)[fmt] as Json | undefined;
      if (f && typeof f.url === "string" && f.url.startsWith("https://")) {
        return { url: f.url, width: Number(f.width) || 200, height: Number(f.height) || 200 };
      }
    }
  }
  return null;
}

function normalise(item: Json) {
  const files = item.file ?? item.files;
  const preview = pick(files, SIZES_PREVIEW, FORMATS_PREVIEW);
  const full = pick(files, SIZES_FULL, FORMATS_FULL);
  if (!preview || !full) return null;
  return {
    id: String(item.id ?? item.slug ?? full.url),
    title: typeof item.title === "string" ? item.title.slice(0, 100) : "",
    preview,
    full,
  };
}

export async function GET(req: NextRequest) {
  const key = process.env.KLIPY_API_KEY;
  if (!key) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  const endpoint = q ? "search" : "trending";
  const params = new URLSearchParams({ per_page: "24", page: "1", content_filter: "medium" });
  if (q) params.set("q", q);

  try {
    const res = await fetch(`${API}/${encodeURIComponent(key)}/gifs/${endpoint}?${params}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });

    const body = (await res.json()) as Json;
    const page = (body.data ?? {}) as Json;
    const list = Array.isArray(page.data) ? page.data : Array.isArray(body.data) ? body.data : [];
    const items = (list as Json[]).map(normalise).filter(Boolean);

    return NextResponse.json(
      { items },
      { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}
