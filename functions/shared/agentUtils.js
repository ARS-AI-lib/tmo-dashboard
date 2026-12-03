// Copied (not rewritten) from /Users/ar667094/Downloads/Claude/agent-library/src/lib/agentUtils.js on 2026-12-03.
// Functions must be self-contained; keep in sync manually. Only the parts used by lib/aiSdlc.js are copied.

// sdlcProcessMapping stores a display string like "2.2 High-Level User Story
// Development" — extract just the leading process id (e.g. "2.2") for
// joining against sdlcProcesses.id.
export function extractProcessId(s) {
  if (!s) return '';
  const t = String(s).replace(/[​‌‍﻿]/g, '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^(\d+\.\d+[A-Za-z]?)\b/);
  return m ? m[1] : t;
}

export function agentProcessIds(agent) {
  if (!agent?.sdlcProcessMapping) return [];
  return String(agent.sdlcProcessMapping).split(',').map(extractProcessId).filter(Boolean);
}

export function normalizeProgress(raw) {
  const num = typeof raw === 'number' ? raw : parseInt(String(raw || '').replace('%', ''), 10);
  return isNaN(num) ? 0 : num;
}
