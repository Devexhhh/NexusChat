/**
 * App downloads. The files live on the GitHub release (they're too big for the site
 * itself); "latest/download" always points at the newest release, so publishing a new
 * release updates these links without a site deploy.
 */
const RELEASES = "https://github.com/Devexhhh/NexusChat/releases/latest/download";

export const DOWNLOADS = {
  windows: {
    url: `${RELEASES}/Nexus-Setup.exe`,
    file: "Nexus-Setup.exe",
    size: "124 MB",
    requires: "Windows 10 or 11, 64-bit",
  },
  android: {
    url: `${RELEASES}/Nexus.apk`,
    file: "Nexus.apk",
    size: "2.5 MB",
    requires: "Android 8.0 or newer",
  },
} as const;

export const RELEASES_PAGE = "https://github.com/Devexhhh/NexusChat/releases/latest";
