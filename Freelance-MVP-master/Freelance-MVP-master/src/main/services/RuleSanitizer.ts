const NON_RULE_PATTERNS: RegExp[] = [
  /^\s*#?define\b/i,
  /^\s*(const|static|volatile|uint\d*_t|int\d*_t|char|float|double|bool|void)\b/i,
  /^\s*(if|for|while|switch|case|return|else)\b/i,
  /^\s*(serial\.|uart_|snprintf\(|printf\(|resp\[|payload\[)/i,
  /^\s*(step\s*\d+\s*:|@brief|todo:|copyright\b)/i,
  /^\s*\/\//,
  /^\s*\/\*/,
  /^\s*\*/,
  /^\s*\{?\s*\}?\s*$/,
  /^\s*".*"\s*,?\s*$/
];

const NORMATIVE_HINT = /\b(must|must not|never|always|before|after|only|ensure|avoid|require|timeout|retry|limit|synchronize|initialize|erase|write|check|validate|disable|enable|pause|resume)\b/i;
const MODAL_SEMANTICS = /\b(must|must not|never|always)\b/i;
const CONDITIONAL_SEMANTICS = /\b(before|after|when|unless|if)\b/i;
const ACTION_START = /^(open|initialize|synchronize|erase|write|check|validate|disable|enable|pause|resume|limit|retry|drain|re-initialize|request|send|forward|parse|normalize|accept|inspect|capture|notify|load|backup|prefer|stop|apply|allow|deinitialize|invalidate|rate\s+limit)\b/i;
const CONCRETE_TERMS = /\b(bootloader|flash|wifi|uart|heartbeat|checksum|timeout|retry|buffer|buffers|packet|isr|interrupt|namespace|credential|settings|memory|register|gpio|spi|i2c|can|hal|firmware|storage|document|operation)\b/i;
const SOFT_LANGUAGE = /\b(should|may|might|can|optional|could|possibly|typically|generally|example|examples|note|notes|consider)\b/i;
const META_LANGUAGE = /\b(code|module|system|document|feature description|best practice|coding standard|overview|summary|example|examples)\b/i;
const NOISE_PATTERN = /\b(debug|log|printf|snprintf|trace|pack\b|payload\b|header\s+layout|little-endian|big-endian|variable\s+to\s+track|guarded|placeholder)\b/i;
const ARTIFACT_PATTERN = /\/\*|\*\/|\/\/|^\s*\{|^\s*\}|\bcmd_[A-Z0-9_]+\b/i;
const PLACEHOLDER_PATTERN = /\bcalled\s+in\b|\bcalled\s*(?:[,.;]|$)|\bnamespace\s+in\s+(?:in|read-?only)\b|\b(?:namespace|name|id)\s+called\s+(?:none|null|n\/a|unknown)\b/i;

export const MIN_PERSISTED_RULES = 6;
export const MIN_PERSISTENCE_CONFIDENCE = 0.72;

export type RulePersistenceAudit = {
  acceptedRules: string[];
  averageConfidence: number;
  acceptedCount: number;
  totalCount: number;
  minRequiredRules: number;
  minRequiredConfidence: number;
};

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function stripLeadingLabel(text: string): string {
  return text
    .replace(/^\s*rule\s*\d+\s*[:.)-]?\s*/i, "")
    .replace(/^\s*[-*]\s+/, "")
    .trim();
}

function looksLikeCode(text: string): boolean {
  if (NON_RULE_PATTERNS.some((pattern) => pattern.test(text))) {
    return true;
  }

  const symbolHits = (text.match(/[{}();=<>\[\]]/g) ?? []).length;
  return symbolHits >= 3;
}

function hasEnforceableStructure(text: string): boolean {
  const cleaned = normalizeWhitespace(text);
  const words = cleaned.split(/\s+/).length;
  if (words < 6) {
    return false;
  }

  const hasModal = MODAL_SEMANTICS.test(cleaned);
  const hasCondition = CONDITIONAL_SEMANTICS.test(cleaned);
  const hasDomain = CONCRETE_TERMS.test(cleaned);
  const hasSemantics = hasModal || hasCondition;

  return hasDomain && hasSemantics;
}

function normalizeRuleForPersistence(text: string): string {
  let normalized = normalizeWhitespace(text).replace(/[.;]+$/, "");
  normalized = normalized.replace(/^ensure\s+/i, "");

  if (!MODAL_SEMANTICS.test(normalized) && !CONDITIONAL_SEMANTICS.test(normalized) && ACTION_START.test(normalized)) {
    normalized = `Must ${normalized.charAt(0).toLowerCase()}${normalized.slice(1)}`;
  }

  if (normalized.length > 0) {
    normalized = `${normalized.charAt(0).toUpperCase()}${normalized.slice(1)}`;
  }

  return normalized;
}

function scoreRuleForPersistence(text: string): number {
  let score = 0;
  const cleaned = normalizeWhitespace(text);

  if (cleaned.length >= 24 && cleaned.length <= 180) {
    score += 0.12;
  } else if (cleaned.length >= 16) {
    score += 0.05;
  }

  if (NORMATIVE_HINT.test(cleaned)) {
    score += 0.28;
  }

  if (ACTION_START.test(cleaned)) {
    score += 0.2;
  }

  if (CONCRETE_TERMS.test(cleaned)) {
    score += 0.15;
  }

  if (/\b(before|after|only|unless|when|while|until|if)\b/i.test(cleaned)) {
    score += 0.1;
  }

  if (/\b(must not|never|avoid)\b/i.test(cleaned)) {
    score += 0.05;
  }

  if (/[0-9]/.test(cleaned) || /\b(STM32|ESP32|HAL|ISR|GPIO|UART|I2C|SPI|CAN)\b/.test(cleaned)) {
    score += 0.05;
  }

  if (SOFT_LANGUAGE.test(cleaned)) {
    score -= 0.25;
  }

  if (META_LANGUAGE.test(cleaned)) {
    score -= 0.25;
  }

  if (NOISE_PATTERN.test(cleaned) || ARTIFACT_PATTERN.test(cleaned)) {
    score -= 0.6;
  }

  if (looksLikeCode(cleaned)) {
    score -= 1;
  }

  return Math.max(0, Math.min(1, score));
}

function rewriteWeakRule(raw: string): string | null {
  const text = normalizeWhitespace(stripLeadingLabel(raw)).replace(/["`]/g, "");
  if (!text) {
    return null;
  }

  const namespaceMatch = text.match(/open\s+(?:a\s+)?(?:storage\s+)?namespace\s+(?:called\s+)?([A-Za-z0-9_-]+)/i);
  if (namespaceMatch && /read-?only|\btrue\b/i.test(text)) {
    const namespace = namespaceMatch[1].toLowerCase();
    if (["in", "called", "read", "readonly", "mode"].includes(namespace)) {
      return null;
    }
    return `Open storage namespace ${namespaceMatch[1]} in read-only mode before loading persisted settings`;
  }

  const descriptiveMatch = text.match(/^(?:the\s+)?(?:code|module|system|firmware)\s+(manages|handles|controls|supports|provides)\s+(.+)$/i);
  if (descriptiveMatch) {
    const verbMap: Record<string, string> = {
      manages: "manage",
      handles: "handle",
      controls: "control",
      supports: "support",
      provides: "provide"
    };
    const verb = verbMap[descriptiveMatch[1].toLowerCase()] ?? descriptiveMatch[1].toLowerCase();
    const rest = descriptiveMatch[2].replace(/[.;]+$/, "");
    return `The firmware must ${verb} ${rest} according to the documented operating sequence`;
  }

  const sequencedRuleMatch = text.match(/^(.*\b(before|after|when|unless|if)\b.*)$/i);
  if (sequencedRuleMatch && CONCRETE_TERMS.test(text)) {
    return text.replace(/[.;]+$/, "");
  }

  const passiveConditionMatch = text.match(/^([A-Za-z0-9][A-Za-z0-9\s_-]{2,80}?)\s+are\s+(.+\b(before|after|when|unless|if)\b.+)$/i);
  if (passiveConditionMatch && CONCRETE_TERMS.test(text)) {
    const subject = passiveConditionMatch[1].trim();
    const predicate = passiveConditionMatch[2].replace(/[.;]+$/, "");
    return `${subject} must be ${predicate}`;
  }

  const startsWithVerb = text.match(/^(initialize|synchronize|erase|write|check|validate|disable|enable|pause|resume|limit|retry|drain|re-initialize|inspect|capture|parse|forward|request|accept|apply|load|deinitialize)\b/i);
  if (startsWithVerb) {
    return text.replace(/[.;]+$/, "");
  }

  if (NORMATIVE_HINT.test(text)) {
    return text.replace(/[.;]+$/, "");
  }

  return null;
}

export function assessRulesForPersistence(rules: string[]): RulePersistenceAudit {
  const seen = new Set<string>();
  const output: string[] = [];
  const scores: number[] = [];

  for (const rule of rules) {
    const cleaned = normalizeWhitespace(stripLeadingLabel(rule));
    if (!cleaned || cleaned.length < 16) {
      continue;
    }

    if (looksLikeCode(cleaned)) {
      continue;
    }

    const rewritten = rewriteWeakRule(cleaned);
    if (!rewritten) {
      continue;
    }

    const normalizedForSave = normalizeRuleForPersistence(rewritten);

    if (NOISE_PATTERN.test(normalizedForSave) || ARTIFACT_PATTERN.test(normalizedForSave) || PLACEHOLDER_PATTERN.test(normalizedForSave)) {
      continue;
    }

    if (!hasEnforceableStructure(normalizedForSave)) {
      continue;
    }

    const score = scoreRuleForPersistence(normalizedForSave);
    if (score < 0.55) {
      continue;
    }

    const normalized = normalizedForSave;
    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    output.push(normalized);
    scores.push(score);
  }

  const averageConfidence = output.length > 0 ? scores.reduce((sum, score) => sum + score, 0) / output.length : 0;

  return {
    acceptedRules: output,
    averageConfidence,
    acceptedCount: output.length,
    totalCount: rules.length,
    minRequiredRules: MIN_PERSISTED_RULES,
    minRequiredConfidence: MIN_PERSISTENCE_CONFIDENCE
  };
}

export function assertRulesArePersistable(rules: string[]): RulePersistenceAudit {
  const audit = assessRulesForPersistence(rules);

  if (audit.acceptedCount < MIN_PERSISTED_RULES) {
    throw new Error(
      `Refusing to save: only ${audit.acceptedCount} enforceable rules remained after strict filtering; need at least ${MIN_PERSISTED_RULES}.`
    );
  }

  if (audit.averageConfidence < MIN_PERSISTENCE_CONFIDENCE) {
    throw new Error(
      `Refusing to save: final rule set confidence ${audit.averageConfidence.toFixed(2)} is below ${MIN_PERSISTENCE_CONFIDENCE.toFixed(2)}.`
    );
  }

  return audit;
}

export function sanitizeRulesForPersistence(rules: string[]): string[] {
  return assessRulesForPersistence(rules).acceptedRules;
}
