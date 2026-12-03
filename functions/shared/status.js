// Copied (not rewritten) from /Users/ar667094/Downloads/Claude/agent-library/src/lib/status.js on 2026-12-03.
// Functions must be self-contained; keep in sync manually. Only the parts used by lib/aiSdlc.js are copied.

export function phaseForProgress(p) {
  const progress = typeof p === 'number' ? p : 0;
  if (progress >= 100) return 'ru';
  if (progress >= 90) return 'pilot';
  if (progress >= 11) return 'ip';
  return 'td';   // 0-10% — "Not Start" bucket retired 2026-07-06, folds into To Do
}
