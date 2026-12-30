import { classify } from './classify.js';
import { withRetry } from './retry.js';

const MAX_AGE_MS = 10 * 60 * 1000;
const SAFE_OWNERS = new Set(['shared-pool']);

const done = () => ({ outcome: 'done' });
const reply = (text) => ({ outcome: 'reply', text });
const escalate = (reason) => ({ outcome: 'escalate', reason });
const silent = (reason) => ({ outcome: 'silent', reason });

export function createBot({ crm, allowedGroups, audit = [], now = Date.now, retry }) {
  // Only reads are retried: repeating a write that timed out could apply it twice.
  const read = (fn) => withRetry(fn, retry);

  async function act(q) {
    const lead = q.leads[0] ? await read(() => crm.get(q.leads[0])) : null;
    if (!lead) return escalate('lead missing or not found');

    switch (q.type) {
      case 'duplicate_check': {
        const others = (await read(() => crm.findByPhone(lead.phone))).filter((id) => id !== lead.id);
        return reply(others.length ? `Possible duplicate: ${others.join(', ')}` : 'There are no duplicates');
      }
      case 'add_email':
        audit.push({ action: 'add_email', before: lead });
        await crm.update(lead.id, { email: q.email, altEmail: lead.email });
        return done();
      case 'log_session': {
        if (lead.sessions.includes(q.minutes)) return reply('This session is already logged');
        audit.push({ action: 'log_session', before: lead });
        await crm.update(lead.id, { sessions: [...lead.sessions, q.minutes] });
        return done();
      }
      case 'merge': {
        const child = await read(() => crm.get(q.leads[1]));
        if (!child) return escalate('second lead not found');
        if (child.phone !== lead.phone) return escalate('phone numbers do not match');
        if (![lead, child].every((l) => SAFE_OWNERS.has(l.owner))) return escalate('lead belongs to another rep');
        // Merges cannot be undone, so keep a copy first. If this throws, nothing is merged.
        audit.push({ action: 'merge', keep: lead.id, snapshot: child });
        await crm.merge(lead.id, child.id);
        return done();
      }
      default:
        return escalate(`needs a person: ${q.type}`);
    }
  }

  return async function handle({ group, text, sentAt }) {
    if (!allowedGroups.includes(group)) return silent('group not allowed');
    if (now() - sentAt > MAX_AGE_MS) return silent('old message');
    const q = classify(text);
    if (q.type === 'ignore') return silent('no request');
    try {
      return { type: q.type, ...(await act(q)) };
    } catch (err) {
      return { type: q.type, ...escalate(err.message) };
    }
  };
}
