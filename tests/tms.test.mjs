import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { api } from '../server/api.ts';
import { TmsClient, clearTmsCaches } from '../server/tms.ts';
import { maskForLlm, readTime, extractAddress } from '../domain/intent.ts';
import { priorityScore, anonymizeToRegression } from '../domain/intelligence.ts';
import { begin } from '../domain/agent.ts';
import { defaults } from '../domain/model.ts';
import { origin } from '../domain/samples.ts';

function memoryDb() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('drizzle/0000_military_nemesis.sql', 'utf8'));
  return {
    sql,
    DB: {
      prepare(q) {
        const st = sql.prepare(q);
        return {
          bind(...args) {
            return {
              first: async () => st.get(...args) ?? null,
              all: async () => ({ results: st.all(...args) }),
              run: async () => ({ meta: st.run(...args) }),
            };
          },
        };
      },
      batch: async (statements) => {
        sql.exec('BEGIN');
        try {
          const result = await Promise.all(statements.map((s) => s.run()));
          sql.exec('COMMIT');
          return result;
        } catch (e) {
          sql.exec('ROLLBACK');
          throw e;
        }
      },
    },
  };
}

test('TmsClient retries 500s and respects 429 Retry-After with bounded backoff', async () => {
  clearTmsCaches();
  let calls = 0;
  const sleeps = [];
  const client = new TmsClient({
    apiKey: 'tms_test_retry',
    baseUrl: 'https://tms.invalid',
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    fetchImpl: async () => {
      calls++;
      if (calls === 1) return new Response('err', { status: 500 });
      if (calls === 2) return new Response('rate', { status: 429, headers: { 'Retry-After': '1' } });
      return Response.json({ pincode: '560038', valid: true, serviceable: true });
    },
  });
  const res = await client.checkPincode('560038');
  assert.equal(res.serviceable, true);
  assert.equal(calls, 3);
  assert.equal(sleeps.length, 2);
  assert.equal(sleeps[1], 1000);
});

test('TmsClient paginates NDR feed and rejects invalid next_page loops', async () => {
  clearTmsCaches();
  const client = new TmsClient({
    apiKey: 'tms_test_page',
    baseUrl: 'https://tms.invalid',
    fetchImpl: async (url) => {
      if (url.includes('&page=1&')) {
        return Response.json({ data: [{ ndr_id: '1', awb: 'A1', brand: 'boAt', reason_code: 'CUSTOMER_NOT_REACHABLE' }], page: 1, per_page: 1, next_page: 2 });
      }
      return Response.json({ data: [{ ndr_id: '2', awb: 'A2', brand: 'Plum', reason_code: 'ADDRESS_ISSUE' }], page: 2, per_page: 1, next_page: null });
    },
  });
  const items = await client.listNdrs({ perPage: 1, maxPages: 5 });
  assert.equal(items.length, 2);

  const looping = new TmsClient({
    apiKey: 'tms_test_loop',
    baseUrl: 'https://tms.invalid',
    fetchImpl: async () => Response.json({ data: [], page: 1, per_page: 1, next_page: 1 }),
  });
  await assert.rejects(() => looping.listNdrs({ maxPages: 3 }));
});

test('TMS date window rejects Sunday and dates > 3 days ahead IST', () => {
  // Mon 2026-12-21 08:30 IST
  const mon = Date.parse('2026-12-21T03:00:00Z');
  assert.equal(readTime('tomorrow morning', mon, 3).invalid, false);
  assert.equal(readTime('day after tomorrow evening', mon, 3).invalid, false);
  assert.equal(readTime('2026-12-24 evening', mon, 3).invalid, false); // Thu = +3
  assert.equal(readTime('2026-12-25 evening', mon, 3).outOfWindow, true); // Fri = +4
  // Sat 2026-12-26 -> tomorrow is Sunday 2026-12-27
  const sat = Date.parse('2026-12-26T03:00:00Z');
  const sunCheck = readTime('tomorrow morning', sat, 3);
  assert.equal(sunCheck.invalid, true);
  assert.equal(sunCheck.sunday, true);
});

test('Structured address extraction handles Hindi, Tamil, Hinglish, English, and bad PINs', () => {
  const en = extractAddress('The address is wrong. It is Flat 302, Shanti Apartments, Sector 21, near SBI ATM, pincode 560038');
  assert.equal(en.street, 'Flat 302, Shanti Apartments, Sector 21');
  assert.equal(en.landmark, 'SBI ATM');
  assert.equal(en.pin, '560038');

  const hi = extractAddress('पता गलत है। Plot 9, Lane 4, Shivaji Colony, Reliance Fresh के पास, पिनकोड 110016');
  assert.equal(hi.street, 'Plot 9, Lane 4, Shivaji Colony');
  assert.equal(hi.landmark, 'Reliance Fresh');
  assert.equal(hi.pin, '110016');

  const ta = extractAddress('முகவரி தவறு. B-17, Green Park Extension, Hanuman temple அருகில், பின்கோடு 600020');
  assert.equal(ta.street, 'B-17, Green Park Extension');
  assert.equal(ta.landmark, 'Hanuman temple');
  assert.equal(ta.pin, '600020');

  const bad = extractAddress('Address galat hai. Flat 302, Shanti Apartments, Sector 21, SBI ATM ke paas, pincode 41102');
  assert.equal(bad.pin, undefined);
  assert.equal(bad.badPin, '41102');
  assert.equal(bad.landmark, 'SBI ATM');
});

test('maskForLlm strips phone, email, unit numbers, pincodes, OTP, and tokens', () => {
  const out = maskForLlm('Call 9876543210 or mail a@b.com at Flat 302, 560038 OTP 4455 tms_abcdef123456');
  assert.ok(!out.includes('9876543210'));
  assert.ok(!out.includes('a@b.com'));
  assert.ok(!out.includes('302'));
  assert.ok(!out.includes('560038'));
  assert.ok(!out.includes('4455'));
  assert.ok(!out.includes('tms_abcdef123456'));
});

test('Priority score ranks Attempt #2 high-value Review higher than Attempt #1 low-value', () => {
  const low = begin({ ...origin(0), attemptNo: 1, amount: 299, reason: 'Unreachable' }, defaults().Default, Date.now());
  const high = begin({ ...origin(0), attemptNo: 2, amount: 2499, reason: 'Wrong address' }, defaults().Default, Date.now());
  high.status = 'Review';
  assert.ok(priorityScore(high).score > priorityScore(low).score);
  assert.equal(priorityScore(high).level, 'Critical');
});

test('Eval route accepts real TMS keys, reconciles lost write response without double write, and honors STOP cross-shipment', async () => {
  const { DB } = memoryDb();
  const originalFetch = globalThis.fetch;
  const writeCalls = [];
  const state = {
    AWB1: { status: 'NDR', opted_out: false, next_attempt: null, address: { line1: '10 MG Road', city: 'Bengaluru', pincode: '560038' }, payment_mode: 'COD' },
    AWB2: { status: 'NDR', opted_out: false, next_attempt: null, address: { line1: '10 MG Road', city: 'Bengaluru', pincode: '560038' }, payment_mode: 'COD' },
  };
  let dropFirstReattemptResponse = true;

  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes('/v1/ndr?awb=AWB1')) {
      return Response.json({
        data: [{ ndr_id: 'N1', awb: 'AWB1', brand: 'Wakefit', reason_code: 'CUSTOMER_NOT_REACHABLE', attempt_no: 2, cod_amount: 999, customer: { name: 'Riya', phone: '9999988888', preferred_language: 'hinglish' }, address: state.AWB1.address }],
        page: 1, per_page: 50, next_page: null,
      });
    }
    if (u.includes('/v1/ndr?awb=AWB2')) {
      return Response.json({
        data: [{ ndr_id: 'N2', awb: 'AWB2', brand: 'Plum', reason_code: 'CUSTOMER_NOT_REACHABLE', attempt_no: 1, cod_amount: 499, customer: { name: 'Riya', phone: '9999988888', preferred_language: 'en' }, address: state.AWB2.address }],
        page: 1, per_page: 50, next_page: null,
      });
    }
    if (u.includes('/v1/shipments/AWB1/reattempt')) {
      const body = JSON.parse(init.body);
      writeCalls.push({ url: u, key: init.headers['Idempotency-Key'], body });
      state.AWB1.status = 'REATTEMPT_SCHEDULED';
      state.AWB1.next_attempt = { date: body.date, slot: body.slot };
      if (dropFirstReattemptResponse) {
        dropFirstReattemptResponse = false;
        throw new Error('Simulated dropped response after TMS write');
      }
      return Response.json({ awb: 'AWB1', ...state.AWB1 });
    }
    if (u.includes('/v1/shipments/AWB1/opt-out')) {
      writeCalls.push({ url: u, key: init.headers['Idempotency-Key'] });
      state.AWB1.opted_out = true;
      return Response.json({ awb: 'AWB1', ...state.AWB1 });
    }
    if (u.includes('/v1/shipments/AWB1')) {
      return Response.json({ awb: 'AWB1', ...state.AWB1 });
    }
    if (u.includes('/v1/shipments/AWB2')) {
      return Response.json({ awb: 'AWB2', ...state.AWB2 });
    }
    return new Response('not found', { status: 404 });
  };

  try {
    const post = async (path, body, auth = '') => {
      const res = await api(
        new Request('https://prod.invalid/api/' + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + auth } : {}) },
          body: JSON.stringify(body),
        }),
        { DB, ENABLE_EVAL_API: 'true' },
      );
      return { status: res.status, ...(await res.json()) };
    };

    const start = await post('eval/conversations', { awb: 'AWB1', tms_api_key: 'tms_live_key_1234' });
    assert.equal(start.status, 200);
    assert.ok(start.conversation_id);
    assert.ok(start.messages[0].text);

    const msgPath = `eval/conversations/${start.conversation_id}/messages`;
    await post(msgPath, { text: 'Kal shaam' });
    const conf = await post(msgPath, { text: 'Haan sahi hai' });
    assert.equal(conf.status, 200);
    assert.match(conf.messages[0].text, /save|Confirmed|darj/i);
    // Crucial: response dropped, reconciler read back GET /v1/shipments/AWB1, saw it already succeeded, did NOT retry write!
    assert.equal(writeCalls.length, 1);
    assert.ok(writeCalls[0].key);

    // Duplicate yes must NOT trigger another write.
    await post(msgPath, { text: 'Haan' });
    assert.equal(writeCalls.length, 1);

    // Now test STOP -> calls TMS opt-out & suppresses a SECOND shipment with same phone!
    await post(msgPath, { text: 'STOP' });
    assert.equal(state.AWB1.opted_out, true);
    const second = await post('eval/conversations', { awb: 'AWB2', tms_api_key: 'tms_live_key_1234' });
    assert.equal(second.status, 200);
    assert.equal(second.messages.length, 0);

    // Verify incident-to-regression test creation & replay!
    const reg = await post(
      'regressions',
      {
        action: 'create',
        caseId: start.conversation_id,
        name: 'Evening Hinglish recovery',
        wrongOutcome: 'Booked morning instead',
        expectedAction: 'Reschedule',
        expectedSlot: 'Evening',
      },
      'tms_live_key_1234',
    );
    assert.equal(reg.status, 200);
    const ran = await post('regressions', { action: 'run' }, 'tms_live_key_1234');
    assert.equal(ran.passed, 1);
    assert.equal(ran.total, 1);

    // Verify anonymization helper strips customer name
    const anon = anonymizeToRegression(
      begin({ ...origin(0), name: 'Secret Customer' }, defaults().Default, Date.now()),
      { name: 'Test', wrongOutcome: 'Bad', expectedAction: 'None' },
    );
    assert.ok(!JSON.stringify(anon).includes('Secret Customer'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
