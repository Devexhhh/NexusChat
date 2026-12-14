import { Download, Monitor, Smartphone } from "lucide-react";
import { Tile } from "./Effects";
import { DOWNLOADS, RELEASES_PAGE } from "../../lib/downloads";

const APPS = [
  {
    key: "windows",
    icon: Monitor,
    name: "Windows",
    blurb: "Nexus in its own window, with a desktop and Start menu shortcut.",
    note: "Windows may say it protected your PC because the app is new and unsigned. Choose More info, then Run anyway.",
    ...DOWNLOADS.windows,
  },
  {
    key: "android",
    icon: Smartphone,
    name: "Android",
    blurb: "Nexus on your home screen, full screen, with no browser bars.",
    note: "Open the file after it downloads. If Android asks, allow installs from your browser for this one app.",
    ...DOWNLOADS.android,
  },
] as const;

/** "Get the app" section: Windows installer and Android APK, both thin shells around this site. */
export function Downloads() {
  return (
    <section id="download" className="scroll-mt-20 border-t hairline">
      <div className="mx-auto max-w-6xl px-5 py-28 sm:px-8">
        <h2 className="font-display max-w-[18ch] text-[clamp(1.9rem,3.4vw,2.75rem)]">Get the app</h2>
        <p className="measure mt-4 text-steel">
          The same rooms, in an app of their own. Both apps open this site, so they always have the latest version and you
          can chat with anyone using a browser.
        </p>

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {APPS.map(app => (
            <Tile key={app.key}>
              <div className="relative z-[2] flex h-full flex-col">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-ink-deep text-cream">
                    <app.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-[1.05rem] font-semibold">{app.name}</h3>
                    <p className="text-[0.8rem] text-steel">{app.requires}</p>
                  </div>
                </div>
                <p className="mt-5 text-[0.92rem] leading-relaxed text-steel">{app.blurb}</p>
                <p className="mt-3 text-[0.82rem] leading-relaxed text-steel/80">{app.note}</p>
                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-7">
                  <a href={app.url} className="btn btn-cream" download={app.file}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download for {app.name}
                  </a>
                  <span className="text-[0.8rem] tabular-nums text-steel">
                    {app.file} · {app.size}
                  </span>
                </div>
              </div>
            </Tile>
          ))}
        </div>

        <p className="mt-8 text-[0.85rem] text-steel">
          Every version is listed on the{" "}
          <a href={RELEASES_PAGE} className="underline underline-offset-2 hover:text-cream" target="_blank" rel="noopener noreferrer">
            releases page
          </a>
          .
        </p>
      </div>
    </section>
  );
}
