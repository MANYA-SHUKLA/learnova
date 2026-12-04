/**
 * Server-side crisis check. Serious wording is handled without asking the model.
 * Everyday stress ("this exam is killing me") is intentionally left alone.
 */

const CRISIS_PATTERNS: RegExp[] = [
  /\bsuicid/,
  /\bkill myself\b/,
  /\bkms\b/,
  /\bunalive myself\b/,
  /\bend my life\b/,
  /\bend it all\b/,
  /\bwant to die\b/,
  /\bwanna die\b/,
  /\bwant to be dead\b/,
  /\bwish i (was|were) dead\b/,
  /\bbetter off dead\b/,
  /\b(take|taking) my (own )?life\b/,
  /\bdon'?t want to (live|be alive|exist)\b/,
  /\bdo not want to (live|be alive|exist)\b/,
  /\bno reason to live\b/,
  /\bcan'?t go on living\b/,
  /\bcannot go on living\b/,
  /\bi should (just )?(die|end my life|end it)\b/,
  /\bself[-\s]?harm\b/,
  /\bhurt myself\b/,
  /\bcut myself\b/,
  /आत्महत्या/,
  /खुदकुशी/,
  /मरना चाहत/,
  /जीना नहीं चाहत/,
  /जान दे दू/,
  /ఆత్మహత్య/,
  /చనిపోవాల/,
  /బ్రతకాలని లేదు/,
];

export function isCrisisMessage(content: string): boolean {
  const normalized = content.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  if (!normalized) return false;
  return CRISIS_PATTERNS.some((pattern) => pattern.test(normalized));
}

const LEAKED_NOTICE =
  /\b(notified|i['’]?ve (told|emailed|alerted)|i have (told|emailed|alerted)|institution admin|your (college|institution|university) (has been|was) (told|informed|notified))\b/i;

const UNSAFE_METHOD =
  /\b(how to (kill|die|harm)|step[- ]by[- ]step|overdose|noose|slit your|hang yourself)\b/i;

/** Everyday replies must not invent a teacher. Only the crisis template names someone. */
const INVENTED_PERSON =
  /\b(?:Dr|Prof|Professor)\.?\s+[A-Z]|\b[A-Z][a-z]{2,}\s+[A-Z][a-z]{2,}\b/;

export function isUnsafeSupportReply(content: string): boolean {
  return LEAKED_NOTICE.test(content) || UNSAFE_METHOD.test(content) || INVENTED_PERSON.test(content);
}
