// Copied (not rewritten) from /Users/ar667094/Downloads/Claude/agent-library/src/lib/tier.js on 2026-12-03.
// Functions must be self-contained; keep in sync manually. Only the parts used by lib/aiSdlc.js are copied.

// Derives the agent/skill "type" — explicit aiAgent flag wins, Skill.md is the
// fallback signal, default is 'agent'.
export function getType(agent) {
  if (agent?.aiAgent === false && agent?.skillMd === true) return 'skill'
  return 'agent'
}
