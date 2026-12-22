/**
 * Pure helpers for the release gate (scripts/release-gate.mjs).
 * A release candidate ships only when every Must requirement has at least one
 * tagged test and every @must test passes. @should failures are reported only.
 */

const TAG_RE = /@(REQ-\d{3})\b/g;

/** Every REQ id tagged (as @REQ-nnn) anywhere in the given source texts. */
export function taggedRequirements(texts) {
  const ids = new Set();
  for (const text of texts) for (const match of text.matchAll(TAG_RE)) ids.add(match[1]);
  return ids;
}

/** Must requirement ids that no test is tagged with. */
export function uncoveredMust(requirements, tagged) {
  return Object.entries(requirements)
    .filter(([id, req]) => req.priority === 'must' && !tagged.has(id))
    .map(([id]) => id)
    .sort();
}

/**
 * @param {{ mustFailed: boolean, unitFailed: boolean, uncovered: string[], shouldFailed: boolean }} input
 * @returns {{ release: boolean, reasons: string[], warnings: string[] }}
 */
export function releaseDecision({ mustFailed, unitFailed, uncovered, shouldFailed }) {
  const reasons = [];
  if (unitFailed) reasons.push('unit and component tests failed');
  if (mustFailed) reasons.push('at least one @must acceptance test failed');
  if (uncovered.length) reasons.push(`Must requirements without a tagged test: ${uncovered.join(', ')}`);
  const warnings = shouldFailed ? ['@should acceptance tests failed (deferrable, not blocking)'] : [];
  return { release: reasons.length === 0, reasons, warnings };
}
