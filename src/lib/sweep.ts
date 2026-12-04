export type CleanupStep = {
  id: string;
  label: string;
  note: string;
  defaultGb: number;
  maxGb: number;
  group: "photos" | "apps" | "system" | "cloud";
};

/**
 * Sizes are estimates for a typical phone with a full-ish drive, used as the
 * starting point of a plan. People adjust them; nothing is deleted from here.
 */
export const CLEANUP_STEPS: CleanupStep[] = [
  {
    id: "duplicates",
    label: "Duplicate photos and videos",
    note: "Same shot saved by messaging apps, edits, and burst frames",
    defaultGb: 2.4,
    maxGb: 30,
    group: "photos",
  },
  {
    id: "screenshots",
    label: "Screenshots you never kept",
    note: "Receipts, boarding passes, and one-time codes",
    defaultGb: 1.1,
    maxGb: 12,
    group: "photos",
  },
  {
    id: "videos",
    label: "Old 4K video",
    note: "Switch the camera to 1080p and this stops growing",
    defaultGb: 3.6,
    maxGb: 60,
    group: "photos",
  },
  {
    id: "bigfiles",
    label: "Downloads, installers, and offline maps",
    note: "PDFs you already read, old APKs/IPAs, city maps you visited",
    defaultGb: 2.2,
    maxGb: 40,
    group: "system",
  },
  {
    id: "cache",
    label: "App caches",
    note: "Rebuilt automatically, safe to clear regularly",
    defaultGb: 4.8,
    maxGb: 30,
    group: "apps",
  },
  {
    id: "unusedApps",
    label: "Apps unused for 60+ days",
    note: "Measured by last open, not by install date",
    defaultGb: 3.1,
    maxGb: 50,
    group: "apps",
  },
  {
    id: "messages",
    label: "Message attachments",
    note: "Photos and videos inside chats, mostly never reopened",
    defaultGb: 2.8,
    maxGb: 40,
    group: "apps",
  },
  {
    id: "trash",
    label: "Recently deleted and trash",
    note: "Stays recoverable for 30 days, then vanishes on its own",
    defaultGb: 1.6,
    maxGb: 20,
    group: "system",
  },
  {
    id: "offload",
    label: "Original full-size photos to cloud",
    note: "Keep a small version on the phone, originals in storage",
    defaultGb: 5.5,
    maxGb: 120,
    group: "cloud",
  },
];

export const STEP_BY_ID = new Map(CLEANUP_STEPS.map((s) => [s.id, s]));

export type Plan = Record<string, number>;

export function defaultPlan(): Plan {
  const plan: Plan = {};
  for (const step of CLEANUP_STEPS) {
    const safe = step.id !== "videos";
    plan[step.id] = safe ? step.defaultGb : 0;
  }
  return plan;
}

export function planTotal(plan: Plan, skipped: Set<string> = new Set()): number {
  return Object.entries(plan).reduce(
    (sum, [id, gb]) => (skipped.has(id) ? sum : sum + (Number(gb) || 0)),
    0,
  );
}

/* ------------------------------------------------------------------ */
/* Real file analysis                                                  */
/* ------------------------------------------------------------------ */

export type ScannedFile = {
  id: string;
  name: string;
  size: number;
  type: string;
  path: string;
  modified: number;
  category: FileCategory;
};

export type FileCategory = "photo" | "video" | "audio" | "document" | "archive" | "other";

export function categorize(file: { name: string; type: string }): FileCategory {
  const type = file.type.toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (type.startsWith("image/") || /^(jpe?g|png|gif|heic|heif|webp|bmp|tiff?|dng)$/.test(ext))
    return "photo";
  if (type.startsWith("video/") || /^(mp4|mov|avi|mkv|webm|m4v|3gp)$/.test(ext)) return "video";
  if (type.startsWith("audio/") || /^(mp3|m4a|wav|flac|aac|ogg)$/.test(ext)) return "audio";
  if (/^(pdf|docx?|xlsx?|pptx?|txt|rtf|csv|pages|key|numbers|epub)$/.test(ext)) return "document";
  if (/^(zip|rar|7z|tar|gz|apk|ipa|dmg|exe|iso)$/.test(ext)) return "archive";
  return "other";
}

export type DuplicateGroup = {
  key: string;
  name: string;
  size: number;
  files: ScannedFile[];
  reclaimable: number;
};

export type ScanReport = {
  files: ScannedFile[];
  totalBytes: number;
  totalCount: number;
  duplicates: DuplicateGroup[];
  duplicateBytes: number;
  bigFiles: ScannedFile[];
  byCategory: Record<FileCategory, { bytes: number; count: number }>;
  screenshots: { bytes: number; count: number };
  oldMedia: { bytes: number; count: number };
  reclaimedTargets: number;
  scannedAt: number;
};

/** Exact duplicates: identical name and size (cheap, catches messaging copies and re-imports). */
export function analyseFiles(files: ScannedFile[]): ScanReport {
  const groups = new Map<string, ScannedFile[]>();
  for (const file of files) {
    const key = `${file.name.toLowerCase()}::${file.size}`;
    const bucket = groups.get(key);
    if (bucket) bucket.push(file);
    else groups.set(key, [file]);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [key, bucket] of groups) {
    if (bucket.length > 1) {
      duplicates.push({
        key,
        name: bucket[0].name,
        size: bucket[0].size,
        files: bucket,
        reclaimable: bucket[0].size * (bucket.length - 1),
      });
    }
  }
  duplicates.sort((a, b) => b.reclaimable - a.reclaimable);

  const byCategory: ScanReport["byCategory"] = {
    photo: { bytes: 0, count: 0 },
    video: { bytes: 0, count: 0 },
    audio: { bytes: 0, count: 0 },
    document: { bytes: 0, count: 0 },
    archive: { bytes: 0, count: 0 },
    other: { bytes: 0, count: 0 },
  };
  let totalBytes = 0;
  let screenshots = { bytes: 0, count: 0 };
  let oldMedia = { bytes: 0, count: 0 };
  const yearAgo = Date.now() - 365 * 24 * 3600 * 1000;

  for (const file of files) {
    totalBytes += file.size;
    byCategory[file.category].bytes += file.size;
    byCategory[file.category].count += 1;
    if (/screen ?shot|screenshot/i.test(file.name)) {
      screenshots.bytes += file.size;
      screenshots.count += 1;
    }
    if ((file.category === "photo" || file.category === "video") && file.modified < yearAgo) {
      oldMedia.bytes += file.size;
      oldMedia.count += 1;
    }
  }

  const duplicateBytes = duplicates.reduce((sum, g) => sum + g.reclaimable, 0);
  const bigFiles = [...files].sort((a, b) => b.size - a.size).slice(0, 12);

  return {
    files,
    totalBytes,
    totalCount: files.length,
    duplicates,
    duplicateBytes,
    bigFiles,
    byCategory,
    screenshots,
    oldMedia,
    reclaimedTargets: duplicateBytes + screenshots.bytes,
    scannedAt: Date.now(),
  };
}

export function makeScannedFile(file: File, path?: string): ScannedFile {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    size: file.size,
    type: file.type,
    path: path ?? (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? file.name,
    modified: file.lastModified,
    category: categorize(file),
  };
}

/** Recursively walk dropped folders, capping the walk so the page stays responsive. */
export async function collectDroppedFiles(
  dataTransfer: DataTransfer,
  onProgress?: (count: number) => void,
  limit = 6000,
): Promise<File[]> {
  const out: File[] = [];
  const roots: FileSystemEntry[] = [];
  for (const item of Array.from(dataTransfer.items)) {
    const entry = item.webkitGetAsEntry?.();
    if (entry) roots.push(entry);
  }
  if (roots.length === 0) return Array.from(dataTransfer.files);

  async function walk(entry: FileSystemEntry): Promise<void> {
    if (out.length >= limit) return;
    if (entry.isFile) {
      const file = await new Promise<File | null>((resolve) => {
        (entry as FileSystemFileEntry).file(
          (f) => resolve(f),
          () => resolve(null),
        );
      });
      if (file) {
        Object.defineProperty(file, "webkitRelativePath", {
          value: `${entry.fullPath.replace(/^\//, "")}`,
          configurable: true,
        });
        out.push(file);
        onProgress?.(out.length);
      }
      return;
    }
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      let batch: FileSystemEntry[] = [];
      do {
        batch = await new Promise<FileSystemEntry[]>((resolve) => {
          reader.readEntries(
            (entries) => resolve(entries),
            () => resolve([]),
          );
        });
        for (const child of batch) await walk(child);
      } while (batch.length > 0 && out.length < limit);
    }
  }

  for (const root of roots) await walk(root);
  return out;
}
