import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Funnel_Display } from "next/font/google";
import { Providers } from "./providers";
import { THEME_BOOT_SCRIPT } from "./lib/themes";
import "./globals.css";

// Sinistre by Collletttivo (Jules Durand), SIL Open Font License — see /fonts/Sinistre-OFL.txt
const sinistre = localFont({
  variable: "--font-sinistre",
  display: "swap",
  src: [
    { path: "../public/fonts/Sinistre-Regular.woff2", weight: "400", style: "normal" },
    { path: "../public/fonts/Sinistre-Bold.woff2", weight: "700", style: "normal" },
    { path: "../public/fonts/Sinistre-Dark.woff2", weight: "900", style: "normal" },
  ],
});

const funnel = Funnel_Display({
  variable: "--font-funnel",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Nexus — chat rooms that vanish when everyone leaves",
  description:
    "Open a chat room, share the link, talk. No sign-up, nothing saved: when the last person leaves, the room and its messages are deleted.",
  openGraph: {
    title: "Nexus",
    description: "Chat rooms that vanish when everyone leaves.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1033",
  // Lets the page draw under phone status/gesture bars (and the Android app's system bars);
  // the --sa-* safe-area variables keep content clear of them.
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The boot script may set data-theme before React hydrates, hence suppressHydrationWarning.
    <html lang="en" className={`${sinistre.variable} ${funnel.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
