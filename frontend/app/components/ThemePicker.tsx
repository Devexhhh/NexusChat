"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Palette } from "lucide-react";
import { THEME_IDS, THEMES, useTheme } from "../lib/theme";

/** Palette button that opens a small menu of the site themes. The choice is saved in this browser. */
export function ThemePicker({ align = "right" }: { align?: "left" | "right" }) {
  const { id, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  /** Sideways nudge that keeps the menu on screen when the button sits near an edge. */
  const [shift, setShift] = useState(0);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!open || !menu) return;
    const pad = 12;
    const r = menu.getBoundingClientRect();
    const left = r.left - shift;
    const right = r.right - shift;
    const vw = document.documentElement.clientWidth;
    const next = left < pad ? pad - left : right > vw - pad ? vw - pad - right : 0;
    if (next !== shift) setShift(next);
  }, [open, shift]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setShift(0);
          setOpen(o => !o);
        }}
        className="btn btn-line btn-sm btn-icon"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Change theme"
        title="Theme"
      >
        <Palette className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Theme"
          style={shift ? { translate: `${shift}px 0` } : undefined}
          className={`absolute top-[calc(100%+0.5rem)] z-50 w-60 max-w-[calc(100vw-1.5rem)] rounded-md border border-line-strong bg-panel p-1.5 shadow-2xl animate-rise ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <p className="px-2.5 pb-1.5 pt-1 text-[0.7rem] font-semibold uppercase tracking-[0.09em] text-steel">Theme</p>
          {THEME_IDS.map(themeId => {
            const t = THEMES[themeId];
            const current = themeId === id;
            return (
              <button
                key={themeId}
                type="button"
                role="menuitemradio"
                aria-checked={current}
                onClick={e => {
                  // Keyboard activation reports 0,0: grow from the button's centre instead.
                  const r = e.currentTarget.getBoundingClientRect();
                  const keyboard = e.clientX === 0 && e.clientY === 0;
                  setTheme(themeId, keyboard ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: e.clientX, y: e.clientY });
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-[4px] px-2.5 py-2 text-left text-[0.9rem] transition-colors hover:bg-indigo/20 ${
                  current ? "bg-indigo/15" : ""
                }`}
              >
                <span className="flex overflow-hidden rounded-[3px] border border-line" aria-hidden="true">
                  {t.swatches.map(c => (
                    <span key={c} className="h-5 w-3.5" style={{ background: c }} />
                  ))}
                </span>
                <span className="flex-1">{t.label}</span>
                {current && <Check className="h-4 w-4 text-cream" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
