import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Wordmark } from "./components/Wordmark";
import { SiteNav } from "./components/SiteNav";
import { HeroDemo } from "./components/landing/HeroDemo";
import { JoinInline } from "./components/landing/JoinInline";
import { LiveCount } from "./components/landing/LiveCount";
import { HeroBackdrop } from "./components/landing/HeroBackdrop";
import { FeatureTabs } from "./components/landing/FeatureTabs";
import { Beam, HeroTitle, MagnetLink, Tile } from "./components/landing/Effects";

const PROMISES = [
  {
    title: "Held in memory, never on disk",
    body: "Messages live in the server's memory while the room is open. There's no database to leak and nothing to back up.",
  },
  {
    title: "Deleted the moment it empties",
    body: "When the last person leaves, the room, its code and every message are removed. They can't be reopened.",
  },
  {
    title: "Honest about encryption",
    body: "Traffic is encrypted between you and the server, which passes messages on to the room. It isn't end-to-end encrypted.",
  },
];

const QUESTIONS = [
  {
    q: "Why does connecting sometimes take a while?",
    a: "Nexus runs on a free server that goes to sleep after about 15 minutes with nobody around. The first visit after that wakes it up, which can take 30 to 60 seconds. You can type your name while it starts.",
  },
  {
    q: "What happens if I refresh or lose signal?",
    a: "Nexus reconnects on its own and puts you back in the same room, with the recent messages you missed.",
  },
  {
    q: "How many people can be in a room?",
    a: "Up to 50 at once. There's no limit on how many rooms can be open.",
  },
  {
    q: "Can two people use the same name?",
    a: "Not in the same room. If a name is taken, you'll be asked to pick another one.",
  },
  {
    q: "Can I get a room back after it closes?",
    a: "No. Once everyone has left, the room is gone for good. Open a new one and share the new link.",
  },
];

export default function Landing() {
  return (
    <div className="relative isolate min-h-dvh overflow-x-clip">
      <HeroBackdrop />

      <SiteNav onLanding />

      <main className="relative">
        {/* ── Hero: fills the first screen, copy centred in the viewport ── */}
        <section className="mx-auto flex min-h-[calc(100dvh-4.5rem)] max-w-6xl flex-col items-center justify-center px-5 pb-[4.5rem] text-center sm:px-8">
          <Image
            src="/logo.webp"
            alt="Nexus"
            width={76}
            height={76}
            priority
            className="mb-7 h-[4.75rem] w-[4.75rem] animate-rise drop-shadow-[0_18px_40px_rgba(62,72,130,0.55)]"
          />

          <LiveCount />

          <HeroTitle
            text="Chat rooms that vanish when everyone leaves"
            className="font-display mt-8 max-w-[17ch] text-[clamp(2.5rem,5.6vw,4.4rem)] leading-[1.02]"
          />

          <p className="measure mt-6 text-[1rem] text-steel sm:text-[1.075rem]">
            Pick a name, open a room, send the link. No sign-up and no history. When the last person leaves, the room
            and every message in it are deleted.
          </p>

          <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:flex-row">
            <MagnetLink href="/chat" className="btn btn-cream px-6">
              Open a room <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </MagnetLink>
            <JoinInline />
          </div>
        </section>

        {/* ── Product preview ── */}
        <section className="mx-auto max-w-6xl px-5 sm:px-8" aria-label="Preview of a room">
          <div className="relative mx-auto w-full max-w-5xl">
            <HeroDemo />
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]">
              <Beam />
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 pt-32 pb-28 sm:px-8 lg:pt-44">
            <div className="mb-14 max-w-2xl">
              <h2 className="font-display text-[clamp(1.9rem,3.4vw,2.75rem)]">A room for the conversation, and only the conversation</h2>
              <p className="measure mt-5 text-steel">
                Nexus does one thing: it gives a few people a place to talk for as long as they need, then forgets them.
              </p>
            </div>
            <FeatureTabs />
          </div>
        </section>

        {/* ── Privacy ── */}
        <section id="privacy" className="scroll-mt-20 border-t hairline">
          <div className="mx-auto max-w-6xl px-5 py-28 sm:px-8">
            <h2 className="font-display max-w-[18ch] text-[clamp(1.9rem,3.4vw,2.75rem)]">What happens to your messages</h2>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {PROMISES.map(p => (
                <Tile key={p.title}>
                  <h3 className="relative z-[2] text-[1rem] font-semibold">{p.title}</h3>
                  <p className="relative z-[2] mt-3 text-[0.9rem] leading-relaxed text-steel">{p.body}</p>
                </Tile>
              ))}
            </div>
            <p className="mt-8 text-[0.9rem] text-steel">
              Your name is remembered in your own browser so you don&apos;t retype it. There are no accounts, cookies or
              trackers.
            </p>
          </div>
        </section>

        {/* ── Questions ── */}
        <section id="questions" className="scroll-mt-20 border-t hairline">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-28 sm:px-8 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
            <h2 className="font-display text-[clamp(1.9rem,3.4vw,2.75rem)]">Questions</h2>
            <div className="border-t hairline">
              {QUESTIONS.map(item => (
                <details key={item.q} className="group border-b hairline">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-sm py-4 text-[0.975rem] transition-colors hover:text-cream [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      className="shrink-0 text-steel transition-transform duration-300 group-open:rotate-45"
                      aria-hidden="true"
                    >
                      <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                  </summary>
                  <p className="measure pb-6 text-steel">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Closing ── */}
        <section className="relative border-t hairline">
          <div className="mx-auto flex max-w-6xl flex-col items-center px-5 py-32 text-center sm:px-8">
            <h2 className="font-display max-w-[16ch] text-[clamp(2.1rem,4.2vw,3.25rem)]">Say what you need to say. Then let it go.</h2>
            <div className="mt-10">
              <MagnetLink href="/chat" className="btn btn-cream px-7">
                Open a room <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </MagnetLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t hairline">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-[0.85rem] text-steel sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Wordmark />
          <p>Nothing here is saved. That&apos;s the point.</p>
        </div>
      </footer>
    </div>
  );
}
