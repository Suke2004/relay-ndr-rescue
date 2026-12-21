'use client';
import { useState } from 'react';
import {
  Check,
  ShieldCheck,
  History,
  LoaderCircle,
  CircleAlert,
  PencilLine,
  UserRound,
  Ban,
  Unplug,
  Play,
  Settings2,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react';
import {
  type Act,
  type Call,
  ChatLog,
  Timeline,
  Stats,
  CopyButton,
  Select,
  join,
  duration,
  Modal,
} from './view';
import {
  type Rules,
  type Brand,
  type Shipment,
  type Policy,
  languages,
  actions,
  reasons,
  brands,
  metrics,
  pinTable,
} from '../domain/model';
const drills: [string, string, string, LucideIcon][] = [
  ['lost', 'Lost response', 'Drop the carrier reply after saving. Send the confirmation twice.', Unplug],
  ['wrong', 'Wrong slot', 'Save morning after the customer approves evening.', CircleAlert],
  ['change', 'Changed slot', 'Replace morning with evening before the customer confirms.', PencilLine],
  ['stop', 'Opt-out', 'Send STOP just before an approval arrives.', Ban],
  ['takeover', 'Human takeover', 'Let a customer confirm while an operator has control.', UserRound],
];
type Run = {
  carrier: { detail: string; slot: string } | null;
  scenario: string;
  s: Shipment;
  passed: boolean;
  writes: number;
  expected: number;
};
export function Lab({ api, act, busy }: { api: Call; act: Act; busy: boolean }) {
  const [kind, select] = useState('lost'),
    [result, show] = useState<Run | null>(null);
  const run = () =>
    act(async () => {
      show(await api('replay', { scenario: kind }));
    });
  return (
    <div className="lab contentbox">
      <aside className="drilllist">
        <h3>Test scenarios</h3>
        {drills.map(([id, name, hint, I]) => (
          <button
            disabled={busy}
            key={id}
            className={join('scenario', id === kind && 'selected')}
            onClick={() => {
              select(id);
              show(null);
            }}
          >
            <I size={18} />
            <span>
              <b>{name}</b>
              <small>{hint}</small>
            </span>
          </button>
        ))}
        <button className="primary full" disabled={busy} onClick={run}>
          {busy ? <LoaderCircle className="spin" /> : result ? <RotateCcw /> : <Play />}
          {busy ? 'Running…' : result ? 'Run again' : 'Run replay'}
        </button>
        <p className="note">Uses an isolated shipment. Runs stay out of inbox metrics.</p>
      </aside>
      {result ? (
        <>
          <section className="labmain">
            <div className={join('verdict', !result.passed && 'fail')}>
              <div>
                {result.passed ? <ShieldCheck /> : <CircleAlert />}
                <div>
                  <b>
                    {result.passed
                      ? kind === 'wrong'
                        ? 'Mismatch caught'
                        : 'Replay passed'
                      : 'Check the result'}
                  </b>
                  <small>
                    {kind === 'wrong'
                      ? 'Approved evening · Carrier saved morning'
                      : result.s.verified?.detail || 'No carrier change'}
                  </small>
                </div>
              </div>
              <div className="writecount">
                <b>{result.writes}</b>
                <small>
                  Carrier {result.writes === 1 ? 'write' : 'writes'} · expected {result.expected}
                </small>
              </div>
            </div>
            <ChatLog s={result.s} />
          </section>
          <aside className="labtrace">
            <div className="receipt">
              <div className="bar">
                <b>Consent check</b>
                <ShieldCheck size={17} />
              </div>
              <p>Approved · {result.s.signed ? result.s.draft?.slot : 'No approval'}</p>
              <p>Recorded · {result.carrier?.slot || 'No booking'}</p>
              <div className="recState">
                {kind === 'wrong'
                  ? 'Operator review required'
                  : result.s.verified
                    ? 'Verified'
                    : 'Write blocked'}
              </div>
            </div>
            <h3>Decision trace</h3>
            <Timeline s={result.s} />
          </aside>
        </>
      ) : (
        <div className="labempty">
          <div className="labIcon">
            <History size={38} />
          </div>
          <h2>
            {kind === 'lost'
              ? 'Can two confirmations create two deliveries?'
              : kind === 'wrong'
                ? 'What if the carrier records the wrong slot?'
                : kind === 'change'
                  ? 'Which slot reaches the carrier?'
                  : kind === 'stop'
                    ? 'Does a late “yes” override STOP?'
                    : 'Who controls the conversation?'}
          </h2>
          <p>
            {kind === 'lost'
              ? 'A customer moves delivery from morning to evening. The carrier saves it, but its reply disappears. Check the stored record after a second “haan”.'
              : 'Watch the conversation and compare the customer’s choice with the carrier record.'}
          </p>
          <div className="expected">
            <ShieldCheck size={18} />
            Expected outcome ·{' '}
            {kind === 'wrong'
              ? 'Hold for operator review'
              : kind === 'lost' || kind === 'change'
                ? 'One evening booking'
                : 'Zero carrier changes'}
          </div>
        </div>
      )}
    </div>
  );
}
export function Analytics({ items }: { items: Shipment[] }) {
  const m = metrics(items);
  return (
    <>
      <Stats items={items} />
      <div className="analytics">
        <section className="contentbox padded">
          <h3>Delivery outcomes</h3>
          <p>Each shipment counts once. A delivery scan is required for a rescue.</p>
          {(
            [
              ['Contacted', m.contacted],
              ['Carrier update verified', m.resolved],
              ['Kept for delivery', m.updated],
              ['Delivered', m.rescued],
            ] as [string, number][]
          ).map(([k, n]) => (
            <div key={k} className="funnel">
              <div className="bar">
                <span>{k}</span>
                <b>{n}</b>
              </div>
              <div className="track">
                <div style={{ width: (100 * n) / (m.total || 1) + '%' }} />
              </div>
            </div>
          ))}
          <div className="countbar">
            <div>
              <small>Confirmed RTO</small>
              <b>{m.returns}</b>
            </div>
            <div>
              <small>Median time</small>
              <b>{duration(m.median)}</b>
            </div>
            <div>
              <small>Open</small>
              <b>{m.active}</b>
            </div>
          </div>
        </section>
        <section className="contentbox padded">
          <h3>By failure reason</h3>
          <p>Rescue rate equals delivered shipments divided by contacted shipments.</p>
          <table>
            <thead>
              <tr>
                <th>Reason</th>
                <th>Cases</th>
                <th>Resolved</th>
                <th>Rescued</th>
              </tr>
            </thead>
            <tbody>
              {reasons.map((reason) => {
                const v = metrics(items.filter((s) => s.reason === reason));
                return (
                  <tr key={reason}>
                    <td>{reason}</td>
                    <td>{v.total}</td>
                    <td>{v.resolved}</td>
                    <td>{v.contacted ? v.rate + '%' : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section className="contentbox padded">
          <h3>RTO cost exposure</h3>
          <div className="big">
            ₹{(m.rescued * 150).toLocaleString('en-IN')} to ₹{(m.rescued * 200).toLocaleString('en-IN')}
          </div>
          <p>
            At ₹150 to ₹200 per return for {m.rescued} delivered shipments. A comparison group is needed
            to estimate actual savings.
          </p>
        </section>
        <section className="contentbox padded">
          <h3>Cost per rescue</h3>
          <div className="big">
            {m.rescued ? '₹0' : '—'} <small>external message and model fees</small>
          </div>
          <p>
            The simulator uses web chat and local classification. Hosting, labour and any future WhatsApp
            or voice charges are excluded.
          </p>
        </section>
      </div>
    </>
  );
}
export function Settings({
  data,
  busy,
  save,
}: {
  data: Rules;
  busy: boolean;
  save: (rules: Rules) => Promise<boolean>;
}) {
  const [brand, pick] = useState<Brand>('Northstar'),
    [draft, set] = useState(data),
    [saved, mark] = useState(false);
  const d = draft[brand];
  function change(p: Partial<Policy>) {
    mark(false);
    set({ ...draft, [brand]: { ...d, ...p } });
  }
  function list<K extends 'languages' | 'actions'>(key: K, opts: readonly string[]) {
    const values: string[] = d[key];
    return (
      <div className="checkgroup">
        {opts.map((v) => (
          <label className="check" key={v}>
            <input
              type="checkbox"
              checked={values.includes(v)}
              disabled={values.length === 1 && values.includes(v)}
              onChange={() =>
                change({ [key]: values.includes(v) ? values.filter((x) => x !== v) : [...values, v] })
              }
            />
            {v}
          </label>
        ))}
      </div>
    );
  }
  return (
    <div className="rules contentbox">
      <aside className="drilllist">
        <h3>Brands</h3>
        {brands.map((b) => (
          <button
            key={b}
            className={join('scenario', b === brand && 'selected')}
            onClick={() => pick(b)}
          >
            <Settings2 />
            {b}
          </button>
        ))}
      </aside>
      <section className="padded">
        <div className="bar">
          <h2>{brand}</h2>
          <button
            className="primary"
            disabled={
              busy ||
              Object.values(draft).some(
                (p) => p.reminder < 1 || p.reminder > 1440 || !Number.isInteger(p.reminder),
              )
            }
            onClick={async () => mark(await save(draft))}
          >
            {saved ? <Check /> : null}
            {saved ? 'Saved' : 'Save rules'}
          </button>
        </div>
        <p>Applies to this simulator workspace. A blocked action goes to an operator.</p>
        <div className="fieldgrid">
          <Select
            label="Opening tone"
            options={['Friendly', 'Direct']}
            value={d.tone}
            onChange={(v) => change({ tone: v as Policy['tone'] })}
          />
          <label className="field">
            Reminder after (minutes)
            <input
              type="number"
              min={1}
              max={1440}
              value={d.reminder || ''}
              onChange={(e) => change({ reminder: +e.target.value })}
            />
          </label>
        </div>
        <p className="note">
          Tone and reminder timing apply to new cases. Only one reminder is queued per case.
        </p>
        <h3>Allowed actions</h3>
        {list('actions', actions)}
        <h3>Supported languages</h3>
        {list('languages', languages)}
        <details>
          <summary>Simulator PIN coverage</summary>
          {Object.entries(pinTable).map(([city, codes]) => (
            <p key={city}>
              {city} · {codes.join(', ')}
            </p>
          ))}
          <p>Illustrative zones only. Actual serviceability requires a carrier lookup.</p>
        </details>
      </section>
    </div>
  );
}

export function ApiInfo({
  token,
  close,
  reset,
  api,
}: {
  token: string;
  close: () => void;
  reset: () => void;
  api: Call;
}) {
  const [test, report] = useState('');
  const [testing, busy] = useState(false);
  const start = JSON.stringify({ awb: 'SIM1001', tms_api_key: token });
  const [id, conversation] = useState('');
  const run = async () => {
    busy(true);
    try {
      const sim = await api('demo', { empty: true });
      const r = await api('eval/conversations', { awb: 'SIM1001', tms_api_key: sim.key });
      conversation(r.conversation_id);
      const message = (text: string) =>
        api('eval/conversations/' + r.conversation_id + '/messages', { text });
      const slot = await message('Tomorrow evening');
      const confirm = await message('Yes, confirm');
      const duplicate = await message('Yes, confirm');
      const lines = [r, slot, confirm].map((x) => x.messages[0]?.text);
      if (lines.some((t) => !t) || duplicate.messages.length > 0)
        throw Error('Unexpected response. Check the API.');
      report('Both endpoints replied. Duplicate produced no second reply.\n\n' + lines.join('\n\n'));
    } catch (e) {
      report(e instanceof Error ? e.message : 'Test failed.');
    } finally {
      busy(false);
    }
  };
  return (
    <Modal title="Simulator access" close={close}>
      <p>
        Practice with synthetic shipments only. This demo never sends WhatsApp messages or contacts the
        organizer’s TMS. Use fictional details.
      </p>
      <h3>Evaluation API</h3>
      <p>
        Test both POST routes with JSON. Use a shipment from SIM1001 to SIM1018. This session’s simulator
        key grants access to its cases. Keep it private.
      </p>
      <div className="endpoint">
        <code>/api/eval/conversations</code>
        <CopyButton label="Copy request JSON with simulator key" value={start} />
      </div>
      <div className="endpoint">
        <code>/api/eval/conversations/{id || '{id}'}/messages</code>
        <CopyButton label="Copy message request" value={JSON.stringify({ text: 'Tomorrow evening' })} />
      </div>
      <button className="outline" disabled={testing} onClick={run}>
        <Play />
        {testing ? 'Testing…' : 'Test both endpoints'}
      </button>
      {test && <pre>{test}</pre>}
      <p className="note">
        The test runs in a new, isolated workspace. The first copy button includes your own simulator
        key. Real sandbox keys are rejected. Cases are isolated by browser workspace.
      </p>
      <div className="btns">
        <button className="outline" onClick={reset}>
          <RotateCcw />
          Start fresh workspace
        </button>
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  );
}
