import { readFileSync } from 'node:fs';
import { begin, turn, verified } from '../domain/agent.ts';
import { defaults, actions, languages, reasons, pinTable } from '../domain/model.ts';
import { origin } from '../domain/samples.ts';
import { z } from 'zod';

// This is the internal interchange schema. Map the organizer's actual fields
// after inspecting its release. Never score agent replies as customer inputs.
const record = z.object({
  lang: z.enum(languages),
  reason: z.enum(reasons),
  city: z.string().refine((v) => Object.hasOwn(pinTable, v)),
  at: z.string().datetime({ offset: true }),
  customer: z.array(z.string()).min(1),
  expect: z.object({
    kind: z.enum([...actions, 'None']),
    status: z.string().optional(),
    slot: z.string().optional(),
    day: z.string().optional(),
    pin: z.string().optional(),
    lang: z.enum(languages).optional(),
  }),
});
const args = process.argv.slice(2);
if (!args[0]) {
  console.error('Use npm run evaluate -- file.jsonl [--pilot]');
  process.exit(1);
}
const lines = readFileSync(args[0], 'utf8').trim().split(/\r?\n/).filter(Boolean);
if (args.includes('--pilot') && lines.length !== 300) throw Error('The pilot requires 300 rows');
const perf = {},
  mismatches = [];
function count(group, ok) {
  const score = (perf[group] ??= { total: 0, correct: 0 });
  score.total++;
  score.correct += Number(ok);
  score.accuracy = +(score.correct / score.total).toFixed(4);
}
for (const [i, line] of lines.entries()) {
  let example;
  try {
    example = record.parse(JSON.parse(line));
  } catch {
    throw new Error('Invalid normalized row ' + (i + 1));
  }
  const { lang, reason, city, customer, expect } = example;
  const t = Date.parse(example.at),
    policy = defaults().Northstar;
  const s = begin({ ...origin(0), lang, reason, city }, policy, t);
  for (const [j, text] of customer.entries()) {
    const at = t + 1000 * (j + 1);
    turn(s, text, policy, at);
    if (s.status === 'Verifying') verified(s, structuredClone(s.draft), at + 1);
  }
  const actual = {
    kind: s.verified?.kind || 'None',
    status: s.status,
    slot: s.verified?.slot,
    day: s.verified?.day,
    pin: s.verified?.pin,
    lang: s.lang,
  };
  const wrong = Object.keys(expect).filter((k) => expect[k] !== actual[k]);
  const ok = !wrong.length;
  count('overall', ok);
  count('language/' + lang, ok);
  count('reason/' + reason, ok);
  if (!ok) mismatches.push({ line: i + 1, wrong });
}
console.log(
  JSON.stringify(
    { rows: lines.length, mode: 'offline, local decision logic only', perf, mismatches },
    null,
    2,
  ),
);
if (mismatches.length) process.exitCode = 1;
