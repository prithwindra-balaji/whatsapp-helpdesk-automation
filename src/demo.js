import { createBot } from './bot.js';
import { createCrm } from './crm.js';

const link = (id) => `https://crm.example.com/leads/view?addressId=${id}`;
const audit = [];
const handle = createBot({ crm: createCrm(), allowedGroups: ['demo-group'], audit });

const messages = [
  `Any duplicates? ${link('L101')}`,
  `Please merge ${link('L101')} ${link('L102')}`,
  `Please merge ${link('L101')} ${link('L103')}`,
  `Please add new.mail@example.com ${link('L103')}`,
  `Session done, 45 mins ${link('L103')}`,
  `Session done, 45 mins ${link('L103')}`,
  `Kindly check notes ${link('L103')}`,
  `Something looks odd here ${link('L103')}`,
  'Thanks',
];

for (const text of messages) {
  const r = await handle({ group: 'demo-group', text, sentAt: Date.now() });
  console.log(`\n> ${text.replace(/https?:\S+addressId=/g, '#')}\n  ${r.outcome.toUpperCase()}${r.text || r.reason ? ': ' + (r.text ?? r.reason) : ''}`);
}
console.log(`\nAudit log entries: ${audit.length}`);
