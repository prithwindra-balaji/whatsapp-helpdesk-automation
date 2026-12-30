// Ordered rules: the first match wins, so order is part of the logic.
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const LEAD = /https?:\/\/crm\.example\.com\/leads\/view\?addressId=(L\d+)/gi;

const RULES = [
  ['ignore', (t) => /^(ok|okay|thanks|thank you|noted)[.! ]*$/i.test(t)],
  ['check_notes', (t) => /\b(check|see)\b.*\bnotes?\b/i.test(t)],
  ['add_email', (t) => EMAIL.test(t) && /\b(add|update|change)\b/i.test(t)],
  ['merge', (t, leads) => leads.length === 2 && /\bmerge\b/i.test(t)],
  ['duplicate_check', (t) => /\bduplicates?\b/i.test(t)],
  ['log_session', (t) => /\bsession\b.*\b\d+\s*min/i.test(t)],
];

export function classify(message) {
  const leads = [...new Set([...message.matchAll(LEAD)].map((m) => m[1]))];
  // Strip links first: words inside a URL ("add" in "addressId") must not trigger a rule.
  const text = message.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  const hit = RULES.find(([, test]) => test(text, leads));
  return {
    type: hit ? hit[0] : leads.length ? 'unclassified' : 'ignore',
    leads,
    email: text.match(EMAIL)?.[0] ?? null,
    minutes: Number(text.match(/(\d+)\s*min/i)?.[1]) || null,
  };
}
