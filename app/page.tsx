'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Inbox,
  ChartNoAxesCombined,
  FlaskConical,
  SlidersHorizontal,
  Plus,
  CodeXml,
  X,
  LoaderCircle,
  RefreshCw,
  AlertCircle,
  PlugZap,
  type LucideIcon,
} from 'lucide-react';
import {
  type Workspace,
  type Shipment,
  type Rules,
  brands,
  reasons,
  languages,
  finished,
} from '../domain/model';
import { join, Stats, Queue, Conversation, Details, Modal, Select } from './view';
import { Lab, Settings, Analytics, ApiInfo, RegressionModal } from './tools';

const nav: [string, string, LucideIcon][] = [
  ['Inbox', 'Rescue inbox', Inbox],
  ['Analytics', 'Analytics', ChartNoAxesCombined],
  ['Replay lab', 'Replay & regression lab', FlaskConical],
  ['Brand rules', 'Brand rules', SlidersHorizontal],
];
const sessionKey = 'relay-space-v2';
async function request(url: string, body: object = {}, key = '') {
  const res = await fetch('/api/' + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw new Error('The server did not return JSON. Please try again.');
  const result = (await res.json()) as Workspace & { error?: string; key: string; s: Shipment };
  if (!res.ok) {
    if (res.status === 401) localStorage.removeItem(sessionKey);
    throw new Error(result.error || 'Please try again.');
  }
  return result;
}
export default function Home() {
  const [page, go] = useState(0),
    [data, update] = useState<Workspace | null>(null);
  const [selected, pick] = useState(''),
    [filter, setFilter] = useState('Active');
  const [mobile, setMobile] = useState('list'),
    [modal, open] = useState('');
  const [busy, working] = useState(false),
    [error, setError] = useState(''),
    [generation, renew] = useState(0);
  const [reason, choose] = useState('Unreachable'),
    [lang, language] = useState('English'),
    [brand, company] = useState<string>('Wakefit');
  const serial = useRef(0),
    token = useRef(''),
    lock = useRef(false);
  const call = useCallback((name: string, body: object = {}) => request(name, body, token.current), []);
  const refresh = useCallback(async () => {
    const seq = ++serial.current;
    const ws: Workspace = await call('inbox');
    if (serial.current !== seq) return;
    update(ws);
    pick((id) =>
      ws.cases.some((x) => x.id === id)
        ? id
        : ws.cases.find((v) => !finished(v))?.id || ws.cases[0]?.id || '',
    );
  }, [call]);
  useEffect(() => {
    let live = true;
    if (window.location.hash === '#replay') go(2);
    const init = async () => {
      const saved = localStorage.getItem(sessionKey);
      const key = saved || (await request('demo')).key;
      if (!live) return;
      token.current = key;
      localStorage.setItem(sessionKey, key);
      await refresh();
    };
    init().catch((e) => live && setError(e.message));
    const timer = setInterval(() => {
      if (!document.hidden && !lock.current && token.current)
        refresh().catch((e) => setError(e.message));
    }, 20000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [generation, refresh]);
  async function act(fn: () => Promise<void>) {
    if (lock.current) return;
    setError('');
    lock.current = true;
    working(true);
    serial.current++;
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check the current conversation.');
      await refresh().catch(() => {});
    } finally {
      lock.current = false;
      working(false);
    }
  }
  const s = data?.cases.find((v) => v.id === selected);
  const close = () => open('');
  const focus = (id: string) => {
    pick(id);
    setMobile('chat');
  };
  function patch(fresh: Shipment) {
    update((prev) =>
      prev ? { ...prev, cases: [fresh, ...prev.cases.filter((x) => x.id !== fresh.id)] } : prev,
    );
    if (
      finished(fresh) ||
      (filter === 'Review' && fresh.status !== 'Review' && fresh.status !== 'Human')
    )
      setFilter('All');
  }
  const operator = (action: string) =>
    act(async () => patch((await call('operator', { id: selected, action })).s));
  const refreshShipment = () =>
    act(async () => patch((await call('tms/refresh', { id: selected })).s));
  const connectTms = async (opts: { api_key?: string; base_url?: string; create_sandbox?: boolean }) => {
    const res = await request('tms/connect', opts);
    token.current = res.key;
    localStorage.setItem(sessionKey, res.key);
    await refresh();
  };
  const syncTms = async () => {
    await call('tms/sync', { per_page: 25, max_pages: 1, limit: 20 });
    await refresh();
  };
  const checkPin = async (pincode: string) =>
    (await call('tms/check-pincode', { pincode })) as {
      pincode: string;
      valid: boolean;
      serviceable: boolean;
    };
  const exportCsv = () =>
    act(async () => {
      const res = (await call('export', {})) as { filename: string; csv: string };
      const blob = new Blob([res.csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    });
  const reset = () => {
    window.history.replaceState(null, '', window.location.pathname);
    localStorage.removeItem(sessionKey);
    serial.current++;
    token.current = '';
    pick('');
    update(null);
    open('');
    setMobile('list');
    go(0);
    setFilter('Active');
    renew((i) => i + 1);
  };
  const submit = async (text: string, human: boolean) => {
    let ok = false;
    await act(async () => {
      const r = await call(human ? 'operator' : 'chat', {
        id: selected,
        text,
        version: s?.version,
        action: 'reply',
      });
      patch(r.s);
      ok = true;
    });
    return ok;
  };
  const save = async (rules: Rules) => {
    let ok = false;
    await act(async () => {
      const r = await call('rules', { rules });
      update((v) => (v ? { ...v, policies: r.policies } : v));
      ok = true;
    });
    return ok;
  };
  const start = () =>
    act(async () => {
      const { s } = await call('new', { reason, lang, brand });
      patch(s);
      setFilter('All');
      focus(s.id);
      close();
    });
  const createReg = async (payload: object) => {
    await act(async () => {
      await call('regressions', { action: 'create', ...payload });
      close();
      go(2);
    });
  };
  const navigate = (i: number) => {
    window.history.replaceState(null, '', i === 2 ? '#replay' : window.location.pathname);
    go(i);
    setMobile('list');
    setError('');
  };
  const alert = error && (
    <div className="alert" role="alert">
      <AlertCircle />
      {error}
      <button className="icon sm" onClick={() => setError('')} aria-label="Dismiss">
        <X />
      </button>
    </div>
  );
  const modeLabel =
    data?.tmsConnected ? (data.mode === 'sandbox' ? 'TMS sandbox' : 'TMS live') : 'Demo workspace';
  return (
    <>
      <header className="top">
        <div className="wrap topinner">
          <button className="brand" aria-label="Relay home" onClick={() => navigate(0)}>
            <img src="/favicon.svg" alt="" width={35} height={35} />
            Relay
          </button>
          <nav aria-label="Main">
            {nav.map(([label, , Icon], i) => (
              <button key={label} className={i === page ? 'current' : ''} onClick={() => navigate(i)}>
                <Icon />
                {label}
              </button>
            ))}
          </nav>
          <div className="utility">
            <button
              className={join('sim', data?.tmsConnected && 'live')}
              title="TMS connection & API"
              onClick={() => open('info')}
            >
              <span />
              {modeLabel}
            </button>
            <span className="sep" />
            <button
              className="icon"
              aria-label="TMS API connection"
              title="TMS API connection"
              onClick={() => open('info')}
            >
              <CodeXml />
            </button>
            <button
              className="profile"
              aria-label="Operator workspace"
              title="Operator workspace"
              onClick={() => open('info')}
            >
              OP
            </button>
          </div>
        </div>
      </header>
      <main className={join('wrap', mobile !== 'list' && page === 0 && 'focused')}>
        <div className="heading">
          <h1>{nav[page][1]}</h1>
          {page === 0 && (
            <div className="actions">
              {!data?.tmsConnected ? (
                <button className="outline" onClick={() => open('info')}>
                  <PlugZap />
                  Connect TMS
                </button>
              ) : (
                <button className="outline" disabled={busy} onClick={() => act(syncTms)}>
                  <RefreshCw className={busy ? 'spin' : ''} />
                  Sync NDRs
                </button>
              )}
              <button className="primary" disabled={!data} onClick={() => open('new')}>
                <Plus />
                New case
              </button>
            </div>
          )}
          {page === 1 && (
            <button className="outline" onClick={() => act(refresh)}>
              <RefreshCw className={busy ? 'spin' : ''} />
              Refresh
            </button>
          )}
        </div>
        {!modal && alert}
        {!data ? (
          <div className="loading">
            {error ? (
              <button
                className="outline"
                onClick={() => {
                  setError('');
                  renew((n) => n + 1);
                }}
              >
                <RefreshCw />
                Retry connection
              </button>
            ) : (
              <>
                <LoaderCircle className="spin" />
                Opening Relay workspace…
              </>
            )}
          </div>
        ) : page === 0 ? (
          <>
            <Stats items={data.cases} />
            <div className={join('desk contentbox', mobile)}>
              <Queue items={data.cases} s={s} pick={focus} filter={filter} setFilter={setFilter} />
              {s ? (
                <>
                  <Conversation
                    key={s.id}
                    s={s}
                    busy={busy}
                    submit={submit}
                    toggle={() => operator('toggle')}
                    back={() => setMobile('list')}
                    more={() => setMobile('detail')}
                  />
                  <Details
                    key={'info' + s.id}
                    s={s}
                    busy={busy}
                    close={() => setMobile('chat')}
                    scan={() => operator('scan')}
                    refreshTms={refreshShipment}
                    triggerVoice={() => operator('voice')}
                    createRegression={() => open('regression')}
                  />
                </>
              ) : (
                <div className="empty">Sync open NDRs from the TMS or create a case to start.</div>
              )}
            </div>
          </>
        ) : page === 1 ? (
          <Analytics items={data.cases} onExport={exportCsv} />
        ) : page === 2 ? (
          <Lab api={call} act={act} busy={busy} />
        ) : (
          <Settings
            data={data.policies}
            save={save}
            busy={busy}
            extraBrands={Array.from(new Set(data.cases.map((c) => c.brand)))}
          />
        )}
      </main>
      {modal === 'new' && (
        <Modal title={data?.tmsConnected ? 'Create NDR in TMS sandbox' : 'New demo case'} close={close}>
          {alert}
          <p>
            {data?.tmsConnected
              ? 'Creates a real NDR via POST /v1/sandbox/ndr and starts the rescue conversation.'
              : 'Starts a local case in this demo workspace. Connect a TMS key to write to the live sandbox.'}
          </p>
          <Select label="Failure reason" value={reason} onChange={choose} options={reasons} />
          <div className="fieldgrid">
            <Select label="Language" value={lang} onChange={language} options={languages} />
            <Select label="Brand" value={brand} onChange={company} options={brands} />
          </div>
          <div className="btns">
            <button className="outline" onClick={close}>
              Cancel
            </button>
            <button className="primary" onClick={start} disabled={busy}>
              Start conversation
            </button>
          </div>
        </Modal>
      )}
      {modal === 'regression' && s && (
        <RegressionModal s={s} close={close} submit={createReg} busy={busy} />
      )}
      {modal === 'info' && (
        <ApiInfo
          token={token.current}
          mode={data?.mode || 'demo'}
          tmsBaseUrl={data?.tmsBaseUrl || 'https://d2fx6o52qv8n2b.cloudfront.net'}
          close={close}
          reset={reset}
          onConnectTms={connectTms}
          onSyncTms={syncTms}
          onCheckPin={checkPin}
        />
      )}
    </>
  );
}
