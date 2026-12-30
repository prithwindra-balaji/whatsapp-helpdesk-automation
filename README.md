# WhatsApp helpdesk automation

A small, runnable demo of a helpdesk bot I built for an ed-tech sales team. Sales reps in two cities asked for CRM fixes in WhatsApp groups, and one person read every message and made each change by hand. The bot read the request, made the change when it was safe, and passed the rest to a person.

**This is a clean demo, not the production code.** It was rewritten for this repo. All names, records and rules are invented, and the CRM is an in-memory stand-in. The production system and its data belong to the company and are not included.

## Try it

Needs Node.js 20 or later. There is nothing to install.

```bash
npm run demo
npm test
```

## How it works

```
Chat message -> group and age checks -> classify -> CRM lookup -> act, reply or escalate
```

| Outcome | When |
|---|---|
| **Done** | The request was clear and passed every safety check |
| **Reply** | The answer is information, such as "There are no duplicates" |
| **Escalate** | The request is unclear, risky or failed, so a person takes it |
| **Silent** | Small talk, an old message or a group the bot is not allowed in |

The production version ran on n8n in Docker, with a WhatsApp gateway and the CRM's REST API.

## Design decisions

**Rules instead of AI.** An early version used an AI assistant that proposed changes for me to approve. The final one used fixed keyword rules. CRM merges cannot be undone, so I wanted every decision to trace back to a rule.

**Approval first, then automation.** Risky actions began behind an approval step. I removed it once each path had been checked, and relied on snapshots, limits and escalation instead.

**Snapshot before merging.** The bot saves a copy of the record that will disappear. If it cannot save the copy, it does not merge.

**When unsure, ask a person.** A wrong merge costs far more than a short wait.

## Problems I ran into

- **Links confused the classifier.** CRM links contained words such as "add", so ordinary messages looked like change requests. Links are now removed before matching.
- **Old messages came back.** After an outage, WhatsApp delivered the backlog again. The bot now ignores messages older than ten minutes.
- **Retries failed too.** The CRM limited calls over a few seconds, so quick retries hit the same limit. The waits now outlast it.
- **Some calls never ended.** A request with no time limit could hang forever. Every read now has one.

## Files

| File | Purpose |
|---|---|
| `src/classify.js` | Turns a message into a request type |
| `src/bot.js` | Safety checks and actions |
| `src/retry.js` | Time limits and retries |
| `src/crm.js` | Stand-in CRM with invented records |
| `test/bot.test.js` | Tests for the safety rules |
