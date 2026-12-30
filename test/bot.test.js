import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../src/classify.js';
import { createBot } from '../src/bot.js';
import { createCrm } from '../src/crm.js';
import { withRetry } from '../src/retry.js';

const link = (id) => `https://crm.example.com/leads/view?addressId=${id}`;
const setup = (over = {}) => {
  const crm = over.crm ?? createCrm();
  const audit = over.audit ?? [];
  const handle = createBot({ crm, audit, allowedGroups: ['g'], retry: { waits: [1, 1], timeout: 50 } });
  return { crm, audit, send: (text, o = {}) => handle({ group: 'g', text, sentAt: Date.now(), ...o }) };
};

test('words inside a link do not trigger a rule', () => {
  assert.equal(classify(`a@example.com ${link('L101')}`).type, 'unclassified');
});
test('a request to check notes wins over other wording', () => {
  assert.equal(classify('Check notes, session was 30 mins').type, 'check_notes');
});
test('merge keeps a snapshot first', async () => {
  const { crm, audit, send } = setup();
  assert.equal((await send(`merge ${link('L101')} ${link('L102')}`)).outcome, 'done');
  assert.equal(await crm.get('L102'), null);
  assert.equal(audit[0].snapshot.id, 'L102');
});
test('no snapshot means no merge', async () => {
  const { crm, send } = setup({ audit: { push() { throw new Error('audit log down'); } } });
  assert.equal((await send(`merge ${link('L101')} ${link('L102')}`)).outcome, 'escalate');
  assert.ok(await crm.get('L102'));
});
test('mismatched leads go to a person', async () => {
  const { crm, send } = setup();
  assert.equal((await send(`merge ${link('L101')} ${link('L103')}`)).outcome, 'escalate');
  assert.ok(await crm.get('L103'));
});
test('the same session is not logged twice', async () => {
  const { crm, send } = setup();
  await send(`session 45 mins ${link('L103')}`);
  assert.equal((await send(`session 45 mins ${link('L103')}`)).outcome, 'reply');
  assert.equal((await crm.get('L103')).sessions.length, 1);
});
test('old messages and other groups are left alone', async () => {
  const { send } = setup();
  assert.equal((await send(`duplicates? ${link('L101')}`, { sentAt: Date.now() - 3600000 })).outcome, 'silent');
  assert.equal((await send(`duplicates? ${link('L101')}`, { group: 'other' })).outcome, 'silent');
});
test('unknown requests about a lead go to a person', async () => {
  assert.equal((await setup().send(`odd one ${link('L103')}`)).outcome, 'escalate');
});
test('failed and hung reads are retried', async () => {
  let n = 0;
  const flaky = () => { n++; if (n === 1) throw new Error('429'); return n === 2 ? new Promise(() => {}) : 'ok'; };
  assert.equal(await withRetry(async () => flaky(), { waits: [1, 1], timeout: 20 }), 'ok');
});
