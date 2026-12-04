export type GuideStep = {
  id: string;
  title: string;
  body: string[];
  /** Shown as inline monospace tap paths. */
  path?: string;
  win?: string;
};

export type Guide = {
  id: "iphone" | "android";
  name: string;
  blurb: string;
  steps: GuideStep[];
};

export const GUIDES: Guide[] = [
  {
    id: "iphone",
    name: "iPhone / iPad",
    blurb:
      "iOS hides most cleanup behind Settings. These are the screens that actually move the number.",
    steps: [
      {
        id: "ios-storage",
        title: "Read the real breakdown before deleting anything",
        path: "Settings → General → iPhone Storage",
        body: [
          "The coloured bar at the top is the only number worth trusting. Wait for the list to finish loading — it can take a minute on a full phone.",
          "Each app row shows its total, and tapping it shows what the app itself counts as data versus documents.",
        ],
        win: "Baseline: note the free space shown under the bar.",
      },
      {
        id: "ios-offload",
        title: "Let iOS offload the apps you rarely open",
        path: "Settings → General → iPhone Storage → [App] → Offload App",
        body: [
          "Offload removes the app binary but keeps its documents and login state. Reinstalling restores it exactly.",
          "Use “Offload Unused Apps” to automate this — it only triggers when storage runs low.",
        ],
        win: "Often 1–5 GB on a phone with many games or design apps.",
      },
      {
        id: "ios-photos",
        title: "Turn on Optimize iPhone Storage",
        path: "Settings → [your name] → iCloud → Photos → Optimize iPhone Storage",
        body: [
          "Originals stay in iCloud; the phone keeps a display-size copy. This is the single biggest win for most people.",
          "Confirm you have enough iCloud storage first, or photos will stop uploading.",
        ],
        win: "Frequently 10–40 GB.",
      },
      {
        id: "ios-dupes",
        title: "Merge duplicate photos in the Photos app",
        path: "Photos → Albums → Utilities → Duplicates",
        body: [
          "iOS detects exact and near-duplicate shots. “Merge” keeps the highest-quality version and folds the metadata in.",
        ],
        win: "Usually 0.5–4 GB.",
      },
      {
        id: "ios-recent",
        title: "Empty Recently Deleted",
        path: "Photos → Albums → Utilities → Recently Deleted → Select → Delete All",
        body: [
          "Deleted photos stay for 30 days and keep using space the whole time. Nothing is freed until this album is emptied.",
        ],
      },
      {
        id: "ios-messages",
        title: "Trim message attachments",
        path: "Settings → General → iPhone Storage → Messages → Review Large Attachments",
        body: [
          "Photos and videos inside conversations are usually the second-largest category after photos.",
          "Set Messages → Keep Messages to 1 year if you don't need history forever.",
        ],
        win: "1–8 GB.",
      },
      {
        id: "ios-cache",
        title: "Clear the caches iOS will not clear for you",
        path: "Settings → Safari → Clear History and Website Data",
        body: [
          "For other apps, the reliable route is offload then reinstall — an uninstalled app's cache is deleted with it.",
          "Streaming apps (Spotify, Netflix, YouTube) hold downloads you can delete inside each app's own settings.",
        ],
      },
      {
        id: "ios-passkeys",
        title: "Check that passkeys are actually backed up",
        path: "Settings → [your name] → iCloud → Passwords and Keychain",
        body: [
          "Passkeys on iPhone live in iCloud Keychain and restore with your Apple ID. Turn on iCloud Keychain and two-factor authentication, or they are only on this device.",
          "For the things iCloud Keychain cannot hold — recovery codes, software licences, scans — use the vault in this app.",
        ],
        win: "Insurance, not disk space.",
      },
    ],
  },
  {
    id: "android",
    name: "Android",
    blurb:
      "Android gives you a storage manager, but the useful buttons are scattered. This order avoids re-downloading things you need.",
    steps: [
      {
        id: "and-storage",
        title: "Start in the storage manager",
        path: "Settings → Storage",
        body: [
          "Samsung calls it Device care → Storage; Pixel calls it Storage. The category list is accurate, the “free up space” suggestions are usually conservative.",
          "Tap each category to see the apps and file types responsible.",
        ],
        win: "Baseline: note free space.",
      },
      {
        id: "and-cache",
        title: "Clear the cached data, not the app data",
        path: "Settings → Apps → [App] → Storage & cache → Clear cache",
        body: [
          "Cache is rebuildable; app data is your logins and history. Only tap “Clear storage” if you are happy to sign in again.",
          "Chrome, Instagram, TikTok, and Spotify are the usual offenders — each can hold several GB.",
        ],
        win: "2–10 GB, repeatable monthly.",
      },
      {
        id: "and-files",
        title: "Sweep Downloads and the Android folder",
        path: "Files by Google → Browse → Downloads / Android/media",
        body: [
          "Files by Google has a Duplicates tab and a Large files tab that are safe to use — it previews before deleting.",
          "Android/media holds offline audio and video from messaging apps; it will be re-downloaded only if you open that chat again.",
        ],
        win: "1–6 GB.",
      },
      {
        id: "and-photos",
        title: "Back up photos, then free the originals",
        path: "Google Photos → profile → Photos settings → Backup → Backup quality",
        body: [
          "Choose Storage saver if you want unlimited-style compression, or Original quality if you pay for Google One.",
          "Once backup says “Backup complete”, use Files by Google → Clean → Junk files, then delete the copied DCIM folders you no longer need.",
        ],
        win: "5–30 GB on a camera-heavy phone.",
      },
      {
        id: "and-whatsapp",
        title: "Handle WhatsApp media deliberately",
        path: "WhatsApp → Settings → Storage and data → Manage storage",
        body: [
          "Sort by “Larger than 5 MB” and by forwarded-many-times. Delete the groups you never re-read.",
          "Turn off auto-download for videos so it stops refilling.",
        ],
        win: "1–8 GB.",
      },
      {
        id: "and-apps",
        title: "Uninstall rather than disable",
        body: [
          "Settings → Apps lists install sizes; sort by size if your version allows it. Games and video editors dominate.",
          "Unused preinstalled apps can only be disabled, which saves no space — don't count them.",
        ],
      },
      {
        id: "and-passkeys",
        title: "Confirm Google Password Manager is syncing",
        path: "Settings → Google → Manage your Google Account → Security → Passkeys",
        body: [
          "Passkeys saved to your Google Account are available on every Android device you sign into. Screen-lock-only passkeys are not.",
          "Export recovery codes and important files to a vault entry so a lost phone is not a lost account.",
        ],
        win: "Insurance, not disk space.",
      },
    ],
  },
];

export const GUIDE_PROGRESS_KEY = "tidy.guide.progress.v1";

export function guidePotential(guideId: Guide["id"]): string {
  return guideId === "iphone" ? "up to 40 GB" : "up to 30 GB";
}
