"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { GifAttachment } from "../../lib/useChat";
import { STICKERS, stickerAnimated, stickerPreview } from "../../lib/stickers";

interface GifResult {
  id: string;
  title: string;
  preview: { url: string; width: number; height: number };
  full: { url: string; width: number; height: number };
}

type State =
  | { status: "loading" }
  | { status: "ready"; items: GifResult[] }
  | { status: "unconfigured" }
  | { status: "error" };

type Tab = "gifs" | "stickers";

/**
 * Two tabs: GIFs from KLIPY (through /api/gifs, which holds the key) and free animated
 * stickers (Google's Noto emoji, no key). Without a KLIPY key it opens on Stickers.
 */
export function GifPicker({ onPick, onClose }: { onPick: (gif: GifAttachment) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("gifs");
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ status: "loading" });
  const ref = useRef<HTMLDivElement>(null);
  const autoSwitched = useRef(false);

  // First time we learn GIFs aren't set up, show the stickers instead.
  useEffect(() => {
    if (state.status === "unconfigured" && !autoSwitched.current) {
      autoSwitched.current = true;
      setTab("stickers");
    }
  }, [state.status]);

  const needle = query.trim().toLowerCase();
  const stickers = needle
    ? STICKERS.filter(s => s.name.includes(needle) || s.emoji === query.trim())
    : STICKERS;

  useEffect(() => {
    const ctrl = new AbortController();
    const delay = query ? 350 : 0;
    const timer = setTimeout(async () => {
      setState({ status: "loading" });
      try {
        const res = await fetch(`/api/gifs?q=${encodeURIComponent(query.trim())}`, { signal: ctrl.signal });
        if (res.status === 503) return setState({ status: "unconfigured" });
        if (!res.ok) return setState({ status: "error" });
        const data = (await res.json()) as { items?: GifResult[] };
        setState({ status: "ready", items: data.items ?? [] });
      } catch (err) {
        if ((err as Error).name !== "AbortError") setState({ status: "error" });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (!ref.current?.contains(target) && !target.closest('[aria-label="Send a GIF"]')) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Choose a GIF"
      className="absolute bottom-[calc(100%+0.25rem)] left-4 right-4 z-30 flex h-[min(22rem,calc(100dvh-12rem-var(--sa-top)-var(--sa-bottom)))] min-h-[9rem] flex-col overflow-hidden rounded-md border border-line-strong bg-panel shadow-2xl animate-rise sm:left-6 sm:right-auto sm:w-[25rem]"
    >
      <div className="flex gap-1 border-b border-line px-2 pt-2" role="tablist" aria-label="Picker">
        {(["gifs", "stickers"] as const).map(t => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 pb-2 pt-1 text-[0.75rem] font-semibold uppercase tracking-[0.09em] transition-colors ${
              tab === t ? "border-cream text-cream" : "border-transparent text-steel hover:text-cream"
            }`}
          >
            {t === "gifs" ? "GIFs" : "Stickers"}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 border-b border-line p-2">
        <label className="flex h-9 flex-1 items-center gap-2 rounded-[3px] border border-line-strong bg-ink-deep px-2.5 focus-within:border-cream/70">
          <Search className="h-4 w-4 shrink-0 text-steel" aria-hidden="true" />
          <span className="sr-only">Search GIFs</span>
          <input
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={tab === "gifs" ? "Search KLIPY" : "Search stickers"}
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-[0.92rem] outline-none placeholder:text-steel/70"
          />
        </label>
        <button
          type="button"
          onClick={onClose}
          className="rounded-[3px] p-2 text-steel hover:bg-indigo/25 hover:text-cream"
          aria-label="Close GIFs"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto p-2" role="tabpanel">
        {tab === "stickers" &&
          (stickers.length === 0 ? (
            <p className="px-3 py-10 text-center text-[0.88rem] text-steel">No stickers for “{query}”.</p>
          ) : (
            <div className="grid grid-cols-5 gap-1 sm:grid-cols-6">
              {stickers.map(st => (
                <button
                  key={st.code}
                  type="button"
                  onClick={() => onPick({ url: stickerAnimated(st.code), width: 512, height: 512, title: st.emoji })}
                  className="flex aspect-square items-center justify-center rounded-[4px] p-1.5 transition-transform hover:scale-110 hover:bg-indigo/20"
                  aria-label={`Send ${st.emoji} sticker`}
                  title={st.name.split(" ")[0]}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote emoji artwork */}
                  <img src={stickerPreview(st.code)} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full" />
                </button>
              ))}
            </div>
          ))}

        {tab === "gifs" && state.status === "loading" && (
          <div className="columns-2 gap-1.5 sm:columns-3" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="mb-1.5 animate-pulse rounded-[3px] bg-indigo/20" style={{ height: 70 + ((i * 37) % 60) }} />
            ))}
          </div>
        )}

        {tab === "gifs" && state.status === "unconfigured" && (
          <p className="px-3 py-10 text-center text-[0.88rem] text-steel">
            GIFs aren&apos;t switched on for this site yet. The site owner needs to add a KLIPY API key. Stickers work without one.
          </p>
        )}

        {tab === "gifs" && state.status === "error" && (
          <p className="px-3 py-10 text-center text-[0.88rem] text-steel">Couldn&apos;t load GIFs. Try again in a moment.</p>
        )}

        {tab === "gifs" && state.status === "ready" && state.items.length === 0 && (
          <p className="px-3 py-10 text-center text-[0.88rem] text-steel">No GIFs for “{query}”.</p>
        )}

        {tab === "gifs" && state.status === "ready" && state.items.length > 0 && (
          <div className="columns-2 gap-1.5 sm:columns-3">
            {state.items.map(g => (
              <button
                key={g.id}
                type="button"
                onClick={() => onPick({ url: g.full.url, width: g.full.width, height: g.full.height, title: g.title })}
                className="mb-1.5 block w-full overflow-hidden rounded-[3px] bg-ink-deep outline-offset-2 transition-opacity hover:opacity-85"
                aria-label={`Send GIF: ${g.title || "untitled"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- remote GIF previews */}
                <img
                  src={g.preview.url}
                  alt=""
                  width={g.preview.width}
                  height={g.preview.height}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="block h-auto w-full"
                  style={{ aspectRatio: `${g.preview.width} / ${g.preview.height}` }}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="border-t border-line px-3 py-1.5 text-right text-[0.68rem] uppercase tracking-[0.09em] text-steel">
        {tab === "gifs" ? "Powered by KLIPY" : "Noto Animated Emoji by Google"}
      </p>
    </div>
  );
}
