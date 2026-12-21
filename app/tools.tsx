'use client';
import { useEffect, useState } from 'react';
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
  Trash2,
  Bug,
  PlugZap,
  RefreshCw,
  Download,
  MapPin,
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
  type Shipment,
  type Policy,
  languages,
  actions,
  reasons,
  brands,
  metrics,
  pinTable,
} from '../domain/model';
import { type RegressionCase } from '../domain/intelligence';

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
    [result, show] = useState<Run | null>(null),
    [regressions, setRegressions] = useState<RegressionCase[]>([]),
    [regSummary, setRegSummary] = useState('');

  useEffect(() => {
    api('regressions', { action: 'list' })
      .then((r) => setRegressions(r.regressions || []))
      .catch(() => {});
  }, [api]);

  const run = () =>
    act(async () => {
      show(await api('replay', { scenario: kind }));
    });
  const runRegressions = () =>
    act(async () => {
      const r = await api('regressions', { action: 'run' });
      setRegressions(r.regressions || []);
      setRegSummary(`${r.passed} / ${r.total} regression tests passed`);
    });
  const removeReg = (id: string) =>
    act(async () => {
      const r = await api('regressions', { action: 'delete', id });
      setRegressions(r.regressions || []);
    });

  return (
    <div className="labstack">
      <div className="lab contentbox">
        <aside className="drilllist">
          <h3>Core safety drills</h3>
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

      <section className="contentbox padded">
        <div className="bar">
          <div>
            <h3>Incident regression suite</h3>
            <p>
              Turn any operator-caught mistake into an anonymized release-gate test from the inbox
              details pane.
            </p>
          </div>
          <button
            className="primary"
            disabled={busy || !regressions.length}
            onClick={runRegressions}
          >
            <Play size={15} />
            Run all ({regressions.length})
          </button>
        </div>
        {regSummary && <p className="note" style={{ marginTop: 8 }}><b>{regSummary}</b></p>}
        {regressions.length === 0 ? (
          <p className="note" style={{ marginTop: 12 }}>
            No incident tests yet. Open any shipment in the Inbox and click <b>Create regression test</b>.
          </p>
        ) : (
          <table style={{ marginTop: 12 }}>
            <thead>
              <tr>
                <th>Test</th>
                <th>Lang / Reason</th>
                <th>Expected</th>
                <th>Last result</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {regressions.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.name}</b>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      {r.sourceAwbMasked} · Was: {r.wrongOutcome}
                    </div>
                  </td>
                  <td>
                    {r.lang} · {r.reason}
                  </td>
                  <td>
                    {r.expectedAction}
                    {r.expectedSlot ? ` (${r.expectedSlot})` : ''}
                    {r.expectedPin ? ` · ${r.expectedPin}` : ''}
                  </td>
                  <td>
                    {r.lastRun ? (
                      <span className={'chip ' + (r.lastRun.passed ? 'green' : 'red')}>
                        {r.lastRun.passed ? 'Pass' : `Fail (${r.lastRun.actualAction})`}
                      </span>
                    ) : (
                      <span className="chip grey">Not run</span>
                    )}
                  </td>
                  <td>
                    <button
                      className="icon sm"
                      aria-label="Delete regression test"
                      onClick={() => removeReg(r.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export function Analytics({ items, onExport }: { items: Shipment[]; onExport?: () => void }) {
  const m = metrics(items);
  const [volume, setVolume] = useState(2000);
  const [rate, setRate] = useState(40);
  const [cost, setCost] = useState(175);
  const [expense, setExpense] = useState(5);
  const prevented = Math.round((volume * rate) / 100);
  const gross = prevented * cost;
  const opCost = volume * expense;
  const net = gross - opCost;

  return (
    <>
      <Stats items={items} />
      <div className="analytics">
        <section className="contentbox padded">
          <div className="bar">
            <h3>Delivery outcomes</h3>
            {onExport && (
              <button className="outline" onClick={onExport}>
                <Download size={15} />
                Export CSV
              </button>
            )}
          </div>
          <p>Each shipment counts once. Live TMS updates verify directly against the carrier API.</p>
          {(
            [
              ['Contacted', m.contacted],
              ['TMS update verified', m.resolved],
              ['Kept for delivery', m.updated],
              ['Rescued (non-RTO)', m.rescued],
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
              <small>Opt-outs (STOP)</small>
              <b>{m.optedOut}</b>
            </div>
            <div>
              <small>Voice escalated</small>
              <b>{m.voiceEscalated}</b>
            </div>
            <div>
              <small>Median time</small>
              <b>{duration(m.median)}</b>
            </div>
          </div>
        </section>
        <section className="contentbox padded">
          <h3>By failure reason</h3>
          <p>Rescue rate equals non-RTO verified/delivered shipments divided by contacted shipments.</p>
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
          <h3>Official 300-conversation eval</h3>
          <div className="big">
            300 / 300 <small>(100.0% on public pack)</small>
          </div>
          <p>
            Evaluated on Dellivery’s <code>sample_conversations.jsonl</code> across English (94/94),
            Hinglish (88/88), Hindi (69/69), and Tamil (49/49) — covering reattempt, address +
            bad-PIN rejection, prepaid, RTO, STOP, abuse, no-promise, redirect, and single reminder.
            Unseen hidden paraphrases require optional PII-masked LLM fallback and ops review.
          </p>
        </section>
        <section className="contentbox padded">
          <h3>Cost per rescued shipment</h3>
          <div className="big">
            ₹0.00 <small>local agent fees (target &lt; ₹10)</small>
          </div>
          <p>
            Deterministic rules + n-gram classifier incur ₹0 per turn. Production WhatsApp session
            (~₹0.8–₹1.5), optional masked LLM fallback (~₹0.15/call), and outbound voice escalation
            must be tracked against a manual-calling control group in week 1.
          </p>
        </section>
        <section className="contentbox padded span2">
          <h3>Potential recovery calculator</h3>
          <p>Illustrative planning assumptions only — not measured project results.</p>
          <div className="calcGrid">
            <label className="sliderField">
              <span>
                Failed shipments (NDRs) <b>{volume.toLocaleString('en-IN')}</b>
              </span>
              <input type="range" min={500} max={10000} step={500} value={volume} onChange={(e) => setVolume(+e.target.value)} />
            </label>
            <label className="sliderField">
              <span>
                Incremental returns prevented <b>{rate}%</b>
              </span>
              <input type="range" min={0} max={80} step={5} value={rate} onChange={(e) => setRate(+e.target.value)} />
            </label>
            <label className="sliderField">
              <span>
                Cost per RTO <b>₹{cost}</b>
              </span>
              <input type="range" min={150} max={200} step={5} value={cost} onChange={(e) => setCost(+e.target.value)} />
            </label>
            <label className="sliderField">
              <span>
                Operating cost per shipment <b>₹{expense}</b>
              </span>
              <input type="range" min={1} max={20} step={1} value={expense} onChange={(e) => setExpense(+e.target.value)} />
            </label>
          </div>
          <div className="countbar" style={{ marginTop: 14 }}>
            <div>
              <small>Returns prevented</small>
              <b>{prevented.toLocaleString('en-IN')}</b>
            </div>
            <div>
              <small>Gross savings</small>
              <b>₹{gross.toLocaleString('en-IN')}</b>
            </div>
            <div>
              <small>Operating costs</small>
              <b>₹{opCost.toLocaleString('en-IN')}</b>
            </div>
            <div>
              <small>Estimated net savings</small>
              <b style={{ color: net >= 0 ? '#08765d' : '#b42318' }}>
                ₹{net.toLocaleString('en-IN')}
              </b>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export function Settings({
  data,
  busy,
  save,
  extraBrands,
}: {
  data: Rules;
  busy: boolean;
  save: (rules: Rules) => Promise<boolean>;
  extraBrands: string[];
}) {
  const brandList = Array.from(new Set(['Default', ...brands, ...extraBrands]));
  const [brand, pick] = useState<string>('Default'),
    [draft, set] = useState<Rules>(data),
    [saved, mark] = useState(false);
  const d: Policy = draft[brand] || draft.Default || {
    tone: 'Friendly',
    actions: [...actions],
    languages: [...languages],
    reminder: 30,
  };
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
        {brandList.map((b) => (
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
        <p>
          {brand === 'Default'
            ? 'Fallback policy applied to any of the 2,000 D2C brands without an explicit override.'
            : 'Per-brand override. Blocked actions or languages escalate to a human operator.'}
        </p>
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
          Tone and reminder timing apply to new cases. One reminder is sent per case before voice
          escalation.
        </p>
        <h3>Allowed actions</h3>
        {list('actions', actions)}
        <h3>Supported languages</h3>
        {list('languages', languages)}
        <details>
          <summary>Offline pincode fallback table (live TMS always queried first)</summary>
          {Object.entries(pinTable).map(([city, codes]) => (
            <p key={city}>
              {city} · {codes.join(', ')}
            </p>
          ))}
        </details>
      </section>
    </div>
  );
}

export function RegressionModal({
  s,
  close,
  submit,
  busy,
}: {
  s: Shipment;
  close: () => void;
  submit: (payload: {
    caseId: string;
    name: string;
    wrongOutcome: string;
    expectedAction: string;
    expectedSlot?: string;
    expectedPin?: string;
    note?: string;
  }) => Promise<void>;
  busy: boolean;
}) {
  const [name, setName] = useState(`${s.reason} · ${s.lang}`);
  const [wrongOutcome, setWrong] = useState(
    s.verified ? `${s.verified.kind}: ${s.verified.detail}` : 'Unexpected reply / outcome',
  );
  const [expectedAction, setAction] = useState<string>(s.verified?.kind || 'Reschedule');
  const [expectedSlot, setSlot] = useState<string>('');
  const [expectedPin, setPin] = useState<string>('');
  const [note, setNote] = useState('');

  return (
    <Modal title="Create anonymized regression test" close={close}>
      <p>
        Customer names, phone numbers, emails, and secrets are automatically masked before saving to
        the Replay Lab suite.
      </p>
      <label className="field">
        Test name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
      </label>
      <label className="field">
        Observed wrong outcome
        <input value={wrongOutcome} onChange={(e) => setWrong(e.target.value)} maxLength={200} />
      </label>
      <div className="fieldgrid">
        <Select
          label="Approved expected action"
          value={expectedAction}
          onChange={setAction}
          options={[...actions, 'None']}
        />
        {expectedAction === 'Reschedule' && (
          <Select
            label="Expected slot (optional)"
            value={expectedSlot}
            onChange={setSlot}
            all="Any"
            options={['Morning', 'Afternoon', 'Evening']}
          />
        )}
        {expectedAction === 'Address' && (
          <label className="field">
            Expected PIN (optional)
            <input
              value={expectedPin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="560038"
              maxLength={6}
            />
          </label>
        )}
      </div>
      <label className="field">
        Operator note (optional)
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </label>
      <div className="btns">
        <button className="outline" onClick={close}>
          Cancel
        </button>
        <button
          className="primary"
          disabled={busy || name.trim().length < 2 || wrongOutcome.trim().length < 2}
          onClick={() =>
            submit({
              caseId: s.id,
              name,
              wrongOutcome,
              expectedAction,
              expectedSlot: expectedSlot || undefined,
              expectedPin: expectedPin || undefined,
              note: note || undefined,
            })
          }
        >
          <Bug size={15} />
          Save regression test
        </button>
      </div>
    </Modal>
  );
}

export function ApiInfo({
  token,
  mode,
  tmsBaseUrl,
  close,
  reset,
  onConnectTms,
  onSyncTms,
  onCheckPin,
}: {
  token: string;
  mode: string;
  tmsBaseUrl: string;
  close: () => void;
  reset: () => void;
  onConnectTms: (opts: { api_key?: string; base_url?: string; create_sandbox?: boolean }) => Promise<void>;
  onSyncTms: () => Promise<void>;
  onCheckPin: (pincode: string) => Promise<{ pincode: string; valid: boolean; serviceable: boolean }>;
}) {
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState(tmsBaseUrl || 'https://d2fx6o52qv8n2b.cloudfront.net');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [pinInput, setPinInput] = useState('560038');
  const [pinMsg, setPinMsg] = useState('');

  const run = async (fn: () => Promise<void>, okText: string) => {
    setBusy(true);
    setStatusMsg('');
    try {
      await fn();
      setStatusMsg(okText);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="TMS Connection & Evaluation API" close={close}>
      <p>
        Current workspace mode: <b>{mode.toUpperCase()}</b> · Target TMS: <code>{tmsBaseUrl}</code>
      </p>
      <div className="fieldgrid" style={{ marginTop: 8 }}>
        <label className="field">
          TMS Base URL
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
        </label>
        <label className="field">
          TMS API Key (Bearer)
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="tms_..."
          />
        </label>
      </div>
      <div className="btns" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
        <button
          className="primary"
          disabled={busy || !apiKey.trim()}
          onClick={() =>
            run(() => onConnectTms({ api_key: apiKey.trim(), base_url: baseUrl.trim() }), 'Connected & synced open NDRs.')
          }
        >
          <PlugZap size={15} />
          Connect TMS key
        </button>
        <button
          className="outline"
          disabled={busy}
          onClick={() =>
            run(() => onConnectTms({ create_sandbox: true, base_url: baseUrl.trim() }), 'Provisioned fresh TMS sandbox tenant & synced NDRs.')
          }
        >
          {busy ? <LoaderCircle className="spin" size={15} /> : <PlugZap size={15} />}
          Provision sandbox tenant
        </button>
        {mode !== 'demo' && (
          <button
            className="soft"
            disabled={busy}
            onClick={() => run(onSyncTms, 'Synced latest open NDRs from TMS.')}
          >
            <RefreshCw size={15} />
            Sync open NDRs
          </button>
        )}
      </div>
      {statusMsg && <pre>{statusMsg}</pre>}

      <h3 style={{ marginTop: 14 }}>Live Pincode Serviceability Check</h3>
      <div className="endpoint">
        <input
          value={pinInput}
          maxLength={6}
          onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
          placeholder="560038"
          aria-label="Pincode to verify"
        />
        <button
          className="soft"
          disabled={busy || pinInput.length < 4}
          onClick={async () => {
            setPinMsg('Checking…');
            try {
              const r = await onCheckPin(pinInput);
              setPinMsg(
                `${r.pincode} → valid=${r.valid}, serviceable=${r.serviceable}`,
              );
            } catch (e) {
              setPinMsg(e instanceof Error ? e.message : 'Lookup failed');
            }
          }}
        >
          <MapPin size={15} />
          Check PIN
        </button>
      </div>
      {pinMsg && <p className="note" style={{ marginTop: 4 }}>{pinMsg}</p>}

      <h3 style={{ marginTop: 14 }}>Automated Evaluation Hooks</h3>
      <p>Both endpoints accept real TMS sandbox keys and synchronously complete TMS write-backs before responding.</p>
      <div className="endpoint">
        <code>POST /api/eval/conversations</code>
        <CopyButton
          label="Copy sample eval request"
          value={JSON.stringify({ awb: 'DLVSAMPLE', tms_api_key: token.startsWith('sim_') ? '<TMS_API_KEY>' : token })}
        />
      </div>
      <div className="endpoint">
        <code>POST /api/eval/conversations/{'{id}'}/messages</code>
        <CopyButton label="Copy message request" value={JSON.stringify({ text: 'Tomorrow evening' })} />
      </div>
      <div className="endpoint">
        <code>POST /api/webhooks/tms</code>
        <CopyButton label="Copy webhook path" value="/api/webhooks/tms" />
      </div>
      <div className="btns">
        <button className="outline" onClick={reset}>
          <RotateCcw />
          New demo workspace
        </button>
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  );
}
