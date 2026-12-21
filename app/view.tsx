'use client';
import { useState, useRef, useEffect, type ReactNode } from 'react';
import {
  Package,
  Copy,
  Check,
  CheckCheck,
  X,
  MessagesSquare,
  Clock3,
  CircleCheckBig,
  ShieldCheck,
  ChevronLeft,
  ChevronDown,
  CircleAlert,
  Search,
  UserRound,
  SlidersHorizontal,
  Headset,
  Bot,
  Send,
  MapPin,
  Truck,
  Languages,
  Store,
  ReceiptText,
  MapPinned,
  PackageCheck,
  CircleDollarSign,
  Info,
  Box,
  Map,
  Bike,
  Navigation,
  MessageCircle,
  Star,
  PhoneCall,
  RefreshCw,
  Bug,
  AlertTriangle,
  Link2,
  type LucideIcon,
} from 'lucide-react';
import {
  brands,
  reasons,
  languages,
  actions,
  timeIST,
  dateIST,
  metrics,
  finished,
  type Shipment,
} from '../domain/model';
import { priorityScore } from '../domain/intelligence';
import { suggested } from '../domain/samples';

export const join = (...items: (string | undefined | false)[]) => items.filter(Boolean).join(' ');
export const initial = (n: string) =>
  n
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('');
export const duration = (n: number) => {
  const seconds = Math.round(n * 60);
  return (seconds >= 60 ? Math.floor(seconds / 60) + 'm ' : '') + (seconds % 60) + 's';
};
export type Call = (path: string, value?: object) => Promise<any>;
export type Act = (fn: () => Promise<void>) => Promise<void>;
export const tag = (s: Shipment) => (s.delivered ? 'Delivered' : s.status);
export const color = (s: Shipment) =>
  s.delivered || s.status === 'Updated'
    ? 'green'
    : s.status === 'Confirming'
      ? 'amber'
      : ['Review', 'Returned'].includes(s.status)
        ? 'red'
        : s.status === 'Human'
          ? 'violet'
          : s.status === 'In chat'
            ? 'blue'
            : 'grey';

export function Avatar({ name }: { name: string }) {
  const palette = ['peach', 'lavender', 'mint', 'sky', 'yellow', 'rose', 'blue'];
  const index = ['Aarav', 'Priya', 'Kavin', 'Neha', 'Aditya', 'Diya', 'Rohan'].indexOf(
    name.split(' ')[0],
  );
  return (
    <span className={'avatar ' + palette[index < 0 ? name.charCodeAt(0) % 7 : index]}>
      {initial(name)}
    </span>
  );
}
export function Chip({ s }: { s: Shipment }) {
  return <span className={'chip ' + color(s)}>{tag(s)}</span>;
}
export function PriorityChip({ s }: { s: Shipment }) {
  if (finished(s)) return null;
  const p = priorityScore(s);
  if (p.level === 'Normal') return null;
  return (
    <span
      className={'priority ' + p.level.toLowerCase()}
      title={p.reasons.join(' · ')}
    >
      {p.level}
    </span>
  );
}
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [ok, set] = useState(false);
  const [fallback, show] = useState(false);
  return (
    <>
      <button
        className="icon sm"
        aria-label={ok ? 'Copied' : label}
        title={label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set(true);
            setTimeout(() => set(false), 1800);
          } catch {
            show(true);
          }
        }}
      >
        {ok ? <Check /> : <Copy />}
      </button>
      {fallback && (
        <input
          className="selectcopy"
          aria-label={label}
          value={value}
          readOnly
          onFocus={(e) => e.target.select()}
          onBlur={() => show(false)}
          autoFocus
        />
      )}
    </>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal">
        <div className="bar">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Select({
  value,
  onChange,
  options,
  label,
  all,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  label: string;
  all?: string;
}) {
  return (
    <label className="field">
      {label}
      <span className="select">
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
          {all && <option value="">{all}</option>}
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <ChevronDown size={15} />
      </span>
    </label>
  );
}
const cards: [LucideIcon, string, string, string][] = [
  [MessagesSquare, 'Contacted', 'teal', 'Shipments with an opening message'],
  [CircleCheckBig, 'Resolved', 'blue', 'Confirmed TMS changes, including returns'],
  [PackageCheck, 'Rescued', 'violet', 'Non-RTO verified updates / delivered scans divided by contacted'],
  [Clock3, 'Avg. resolution', 'orange', 'Time from NDR to verified TMS update'],
];
export function Stats({ items }: { items: Shipment[] }) {
  const m = metrics(items);
  const values = [m.contacted, m.resolved, m.rate + '%', m.resolved ? duration(m.mean) : '—'];
  return (
    <div className="stats">
      {cards.map(([I, title, c, hint], i) => (
        <div className="metric" title={hint} key={c}>
          <div className={'boxicon ' + c}>
            <I />
          </div>
          <div>
            <div className="muted">{title}</div>
            <div className="number">
              {values[i]}
              {i === 2 && (
                <small>
                  {m.rescued} of {m.contacted}
                </small>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Timeline({ s }: { s: Shipment }) {
  return (
    <ol className="timeline">
      {s.events
        .slice()
        .reverse()
        .map((e, i) => {
          const I = /lost|withdrawn|failed|mismatch|unresolved|risk/.test(e.label)
            ? CircleAlert
            : /verified|matched|confirmed|Delivery scan|TMS refreshed/.test(e.label)
              ? Check
              : /NDR/.test(e.label)
                ? Package
                : /Operator/.test(e.label)
                  ? Headset
                  : /Voice/.test(e.label)
                    ? PhoneCall
                    : /replied/.test(e.label)
                      ? MessageCircle
                      : /submitted|retry/.test(e.label)
                        ? Truck
                        : ReceiptText;
          return (
            <li key={i} className={join(i === 0 && 'latest', I === CircleAlert && 'warn')}>
              <span className="node">
                <I size={13} />
              </span>
              <div>
                <div>{e.label}</div>
                {e.note && <small>{e.note}</small>}
                <time>
                  {dateIST(e.at)} · {timeIST(e.at)}
                </time>
              </div>
            </li>
          );
        })}
    </ol>
  );
}
export function Evidence({ s }: { s: Shipment }) {
  const c = s.verified || s.draft;
  return (
    <div className={'receipt ' + (s.verified ? 'verified' : '')}>
      <div className="bar">
        <b>{s.verified ? 'Verified change' : s.draft ? 'Proposed change' : 'Next step'}</b>
        {c && <span className="mono">v{s.version}</span>}
      </div>
      {c ? (
        <>
          <div className="recTitle">{c.kind}</div>
          <p>{c.detail}</p>
          <div className="recState">
            {s.verified ? <ShieldCheck size={15} /> : <Clock3 size={15} />}
            {s.verified
              ? s.source === 'tms'
                ? 'Verified in live TMS'
                : 'Matched receipt ledger'
              : s.status === 'Review'
                ? 'Needs manual review'
                : s.signed
                  ? 'Verifying with TMS'
                  : 'Awaiting confirmation'}
          </div>
        </>
      ) : (
        <p>
          {s.status === 'Stopped'
            ? 'Customer opted out. Cross-shipment reminders & calls stopped.'
            : s.status === 'Human'
              ? 'Operator has control. Automatic replies paused.'
              : s.status === 'Review'
                ? 'An operator needs to review the chat.'
                : s.status === 'Closed'
                  ? 'Conversation closed politely. No change made.'
                  : s.status === 'Waiting'
                    ? s.voiceCall
                      ? `Voice call ${s.voiceCall.status}. Waiting for customer.`
                      : s.reminded
                        ? 'Reminder sent. Ready for voice escalation if unanswered.'
                        : 'Waiting for a customer response.'
                    : 'Collecting details from customer.'}
        </p>
      )}
    </div>
  );
}
export function Details({
  s,
  close,
  scan,
  refreshTms,
  triggerVoice,
  createRegression,
  busy,
}: {
  s: Shipment;
  close: () => void;
  scan: () => void;
  refreshTms: () => void;
  triggerVoice: () => void;
  createRegression: () => void;
  busy: boolean;
}) {
  const p = priorityScore(s);
  const rows: [LucideIcon, string, string][] = [
    [Store, 'Brand', s.brand],
    [MapPin, 'City', s.city],
    [CircleDollarSign, 'COD amount', '₹' + s.amount.toLocaleString('en-IN')],
    [Languages, 'Language', s.lang],
  ];
  return (
    <aside className="details">
      <div className="bar">
        <h3>Shipment details</h3>
        <button className="icon sm mobileOnly" aria-label="Close details" onClick={close}>
          <X />
        </button>
      </div>
      <div className="awb">
        <Box size={16} />
        <strong>{s.awb}</strong>
        <CopyButton value={s.awb} label="Copy AWB" />
        <span className={'sourceTag ' + (s.source === 'tms' ? 'live' : '')}>
          {s.source === 'tms' ? 'TMS' : 'Demo'}
        </span>
      </div>
      <dl>
        {rows.map(([I, k, v]) => (
          <div key={k}>
            <dt>
              <I size={16} />
              {k}
            </dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt>
            <CircleAlert size={16} />
            NDR reason
          </dt>
          <dd>
            {s.reason}
            {s.attemptNo && s.attemptNo > 1 ? ` (#${s.attemptNo})` : ''}
          </dd>
        </div>
        {!finished(s) && (
          <div>
            <dt>
              <AlertTriangle size={16} />
              Priority
            </dt>
            <dd title={p.reasons.join(' · ')}>
              <b>{p.level}</b> ({p.score})
            </dd>
          </div>
        )}
        {s.paymentLink && (
          <div>
            <dt>
              <Link2 size={16} />
              Prepaid link
            </dt>
            <dd className="mono">{s.paymentLink.slice(0, 22)}…</dd>
          </div>
        )}
      </dl>
      {s.riskWarning && (
        <div className="riskBox">
          <AlertTriangle size={15} />
          <span>{s.riskWarning}</span>
        </div>
      )}
      <Evidence s={s} />
      <div className="detailActions">
        {s.source === 'tms' && (
          <button className="soft full" disabled={busy} onClick={refreshTms}>
            <RefreshCw size={15} />
            Sync live state from TMS
          </button>
        )}
        {s.source !== 'tms' && s.status === 'Updated' && !s.delivered && (
          <button className="soft full" disabled={busy} onClick={scan}>
            <PackageCheck size={15} />
            Record delivery scan
          </button>
        )}
        {!finished(s) && !s.optedOut && !s.voiceCall && (
          <button className="outline full" disabled={busy} onClick={triggerVoice}>
            <PhoneCall size={15} />
            Trigger voice call
          </button>
        )}
        {s.voiceCall && (
          <div className="voiceStatus">
            <PhoneCall size={14} />
            Voice {s.voiceCall.status} · {s.voiceCall.id}
          </div>
        )}
        <button className="outline full" disabled={busy} onClick={createRegression}>
          <Bug size={15} />
          Create regression test
        </button>
      </div>
      <div className="timelineHead">
        <h3>Timeline</h3>
        <span className="counter">{s.events.length}</span>
      </div>
      <Timeline s={s} />
    </aside>
  );
}
const motifs = [
  Package,
  MapPin,
  Truck,
  MessageCircle,
  Map,
  Star,
  Navigation,
  Bike,
  Headset,
  Box,
  PackageCheck,
  MapPinned,
];
export function Wallpaper() {
  return (
    <div className="paper" aria-hidden>
      {Array.from({ length: 160 }, (_, i) => {
        const I = motifs[(i * 11 + Math.floor(i / 9) * 3) % motifs.length];
        return (
          <I
            key={i}
            size={17 + ((i * 11) % 10)}
            strokeWidth={1.35}
            style={{
              transform:
                'translate(' +
                (i % 2 === 0 ? -8 : 8) +
                'px, ' +
                (((i * 13) % 17) - 8) +
                'px) rotate(' +
                (((i * 27) % 56) - 28) +
                'deg)',
            }}
          />
        );
      })}
    </div>
  );
}
export function ChatLog({ s }: { s: Shipment }) {
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [s.id, s.messages.length]);
  return (
    <div className="chatlog" ref={log}>
      <Wallpaper />
      <div className="stream" aria-live="polite">
        {s.messages.map((m, i) => (
          <div key={i} className={'line ' + m.role}>
            {(i === 0 || dateIST(s.messages[i - 1].at) !== dateIST(m.at)) && (
              <span className="dayLabel">
                {dateIST(m.at) === dateIST(Date.now()) ? 'Today' : dateIST(m.at)}
              </span>
            )}
            <div className="bubble">
              {m.role !== 'customer' && <b>{m.role === 'agent' ? 'Relay' : 'Operator'}</b>}
              {m.text}
              <time>
                {timeIST(m.at)}
                {m.role === 'customer' && <CheckCheck size={15} />}
              </time>
            </div>
          </div>
        ))}
        {s.messages.length === 0 && (
          <span className="dayLabel">
            {s.optedOut ? 'Suppressed by prior opt-out' : 'Pending language review'}
          </span>
        )}
      </div>
    </div>
  );
}

type Filters = {
  reason: string;
  lang: string;
  brand: string;
  status: string;
  outcome: string;
  date: string;
};
const empty: Filters = { reason: '', lang: '', brand: '', status: '', outcome: '', date: '' };
const match = (s: Shipment, f: Filters) =>
  (!f.brand || s.brand === f.brand) &&
  (!f.reason || f.reason === s.reason) &&
  (!f.lang || f.lang === s.lang) &&
  (!f.status || f.status === tag(s)) &&
  (!f.outcome || f.outcome === s.verified?.kind) &&
  (!f.date || new Date(s.created + 19800000).toISOString().slice(0, 10) === f.date);
const statuses = [
  'Waiting',
  'In chat',
  'Confirming',
  'Review',
  'Human',
  'Verifying',
  'Updated',
  'Returned',
  'Stopped',
  'Closed',
  'Delivered',
];
export function Queue({
  items,
  s,
  pick,
  filter,
  setFilter,
}: {
  items: Shipment[];
  s?: Shipment;
  pick: (id: string) => void;
  filter: string;
  setFilter: (v: string) => void;
}) {
  const [q, setQ] = useState(''),
    [show, open] = useState(false),
    [sortBy, setSortBy] = useState<'priority' | 'recent'>('priority'),
    [f, setF] = useState<Filters>(empty);
  const [draft, setDraft] = useState<Filters>(empty);
  const allBrands = Array.from(new Set([...brands, ...items.map((v) => v.brand)]));
  const filtered = items.filter(
    (v) =>
      match(v, f) &&
      [v.name, v.awb, v.brand, v.city, v.reason]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const tabs = ['Active', 'All', 'Review'];
  const shown = filtered
    .filter((v) =>
      filter === 'Active'
        ? !finished(v)
        : filter === 'All' || v.status === 'Review' || v.status === 'Human',
    )
    .slice()
    .sort((a, b) =>
      sortBy === 'priority' ? priorityScore(b).score - priorityScore(a).score || b.changed - a.changed : b.changed - a.changed,
    );
  const count = Object.values(f).filter(Boolean).length;
  const fields: [keyof Filters, string, readonly string[]][] = [
    ['reason', 'NDR reason', reasons],
    ['lang', 'Language', languages],
    ['brand', 'Brand', allBrands],
    ['status', 'Status', statuses],
    ['outcome', 'Verified outcome', actions],
  ];
  return (
    <section className="queue">
      <div className="searchBar">
        <label className="search">
          <Search size={17} />
          <input
            placeholder="Search name or AWB"
            aria-label="Search shipments"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button aria-label="Clear search" className="icon sm" onClick={() => setQ('')}>
              <X />
            </button>
          )}
        </label>
        <button
          aria-label="Filter shipments"
          title="Filter shipments"
          className={join('icon outline', count > 0 && 'applied')}
          onClick={() => {
            setDraft(f);
            open(true);
          }}
        >
          <SlidersHorizontal />
          {count || ''}
        </button>
      </div>
      <div className="tabs">
        {tabs.map((t) => (
          <button key={t} onClick={() => setFilter(t)} className={filter === t ? 'chosen' : ''}>
            {t}
            {t === 'Active' && (
              <span className="counter">{filtered.filter((v) => !finished(v)).length}</span>
            )}
          </button>
        ))}
        <button
          className="sortBtn"
          title="Toggle sort order"
          onClick={() => setSortBy(sortBy === 'priority' ? 'recent' : 'priority')}
        >
          {sortBy === 'priority' ? 'Priority' : 'Recent'}
        </button>
      </div>
      <div className="rows">
        {shown.map((v) => (
          <button
            key={v.id}
            className={join('case', v.id === s?.id && 'selected')}
            onClick={() => pick(v.id)}
          >
            <Avatar name={v.name} />
            <div className="caseBody">
              <div className="bar">
                <strong>
                  {v.name}
                  <PriorityChip s={v} />
                </strong>
                <time>
                  {dateIST(v.changed) === dateIST(Date.now()) ? timeIST(v.changed) : dateIST(v.changed)}
                </time>
              </div>
              <div className="bar minor">
                <span>
                  {v.reason}
                  {v.attemptNo && v.attemptNo > 1 ? ` · #${v.attemptNo}` : ''}
                </span>
                <Chip s={v} />
              </div>
            </div>
          </button>
        ))}
        {!shown.length && (
          <div className="empty">
            <Search />
            <b>No matching shipments</b>
            <button
              className="soft"
              onClick={() => {
                setQ('');
                setF(empty);
                setFilter('All');
              }}
            >
              Show all
            </button>
          </div>
        )}
      </div>
      {show && (
        <Modal title="Filter shipments" close={() => open(false)}>
          <div className="fieldgrid">
            {fields.map(([k, l, opts]) => (
              <Select
                key={k}
                value={draft[k]}
                onChange={(v) => setDraft({ ...draft, [k]: v })}
                label={l}
                all="Any"
                options={opts}
              />
            ))}
            <label className="field">
              NDR date (IST)
              <input
                type="date"
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
              />
            </label>
          </div>
          <div className="btns">
            <button
              onClick={() => {
                setF(empty);
                open(false);
              }}
            >
              Clear filters
            </button>
            <button
              className="primary"
              onClick={() => {
                setF(draft);
                setFilter('All');
                open(false);
              }}
            >
              Apply filters
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
export function Conversation({
  s,
  back,
  more,
  busy,
  submit,
  toggle,
}: {
  s: Shipment;
  back: () => void;
  more: () => void;
  busy: boolean;
  submit: (text: string, human: boolean) => Promise<boolean>;
  toggle: () => void;
}) {
  const [text, set] = useState('');
  const [customer, asCustomer] = useState(false);
  const human = s.status === 'Human' && !customer;
  const locked = finished(s) || s.status === 'Verifying';
  const send = async (t: string) => {
    if (t.trim() && !busy && (await submit(t.trim(), human))) set('');
  };
  return (
    <section className="conversation">
      <header className="person">
        <button aria-label="Back to inbox" className="icon back" onClick={back}>
          <ChevronLeft />
        </button>
        <Avatar name={s.name} />
        <div className="personName">
          <h3>{s.name}</h3>
          <div>
            {s.lang} <span>·</span> {s.brand} <span>·</span> {s.awb}
          </div>
        </div>
        {!locked && (
          <button
            className="outline take"
            disabled={busy}
            onClick={() => {
              asCustomer(false);
              toggle();
            }}
          >
            {s.status === 'Human' ? <Bot /> : <Headset />}
            {s.status === 'Human' ? 'Resume agent' : 'Take over'}
          </button>
        )}
        {locked && <Chip s={s} />}
        <button className="icon mobileOnly" onClick={more} aria-label="Shipment details">
          <Info />
        </button>
      </header>
      <ChatLog s={s} />
      {locked ? (
        <div className="closed">
          <ShieldCheck size={18} />
          {s.optedOut
            ? 'Opted out. Cross-shipment reminders & calls suppressed.'
            : s.status === 'Verifying'
              ? 'Verifying TMS record…'
              : s.delivered
                ? 'Delivery confirmed'
                : s.status === 'Returned'
                  ? 'Return (RTO) confirmed'
                  : s.status === 'Closed'
                    ? 'Chat closed politely'
                    : s.source === 'tms'
                      ? 'Verified in live TMS.'
                      : 'Change verified. Awaiting delivery scan.'}
        </div>
      ) : (
        <div className="compose">
          <div className="suggest">
            {s.status === 'Human' ? (
              <button
                className="soft"
                onClick={() => {
                  asCustomer(!customer);
                  set('');
                }}
              >
                {human ? 'Switch to customer' : 'Switch to operator'}
              </button>
            ) : s.status === 'Review' ? (
              <span>Automation paused. Take over to reply.</span>
            ) : (
              suggested(s).map((t) => (
                <button key={t} disabled={busy} onClick={() => send(t)}>
                  {t}
                </button>
              ))
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <div className="write">
              <UserRound size={18} />
              <input
                maxLength={500}
                value={text}
                aria-label={human ? 'Reply as operator' : 'Reply as customer'}
                onChange={(e) => set(e.target.value)}
                placeholder={human ? 'Reply as operator…' : 'Reply as customer…'}
              />
            </div>
            <button className="primary send" disabled={busy || !text.trim()} aria-label="Send message">
              <Send />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
