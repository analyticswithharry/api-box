import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { generate } from './generate.js';
import './style.css';

const img = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
const show = (x) => JSON.stringify(x, null, 2);
const api = async (url, method = 'GET', data) => {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'x-app-password': sessionStorage.pw || '' }, body: data && JSON.stringify(data) });
  const out = await r.json();
  if (!r.ok) throw new Error(out.error);
  return out;
};
const useStored = (key, initial) => {
  const [v, set] = useState(() => { try { return JSON.parse(localStorage[key]); } catch { return initial; } });
  useEffect(() => { try { localStorage[key] = JSON.stringify(v); } catch { /* storage full or blocked */ } }, [key, v]);
  return [v, set];
};
const Copy = ({ text }) => <button onClick={() => navigator.clipboard.writeText(text)}>Copy</button>;
const PAGES = [
  ['tester', 'Request tester', 'Send REST calls with headers and a token, then save them.', 5474295],
  ['graphql', 'GraphQL', 'Query, add and remove notes with variables.', 12899188],
  ['docs', 'API docs', 'Browse this API or paste your own OpenAPI JSON.', 5474282],
  ['code', 'Client code', 'Generate JavaScript, Python or cURL.', 5474296],
  ['data', 'Data table', 'Search, add and delete records.', 3201585],
  ['monitor', 'Monitor', 'Watch the server’s memory, load and uptime.', 5474295],
];

function Home() {
  return (<>
    <header className="hero" style={{ backgroundImage: `linear-gradient(#0b1a3acc,#0b1a3acc),url(${img(5474282)})` }}>
      <h1>Build and test APIs in one place</h1>
      <p>Send requests, run GraphQL, read docs and generate client code.</p>
      <a className="btn" href="#tester">Send your first request</a>
    </header>
    <div className="cards">{PAGES.map(([id, title, text, photo]) =>
      <a className="card" href={'#' + id} key={id}><img src={img(photo)} alt="" loading="lazy" /><h3>{title}</h3><p>{text}</p></a>)}</div>
  </>);
}

const BLANK = { method: 'GET', url: '/api/notes', params: '', headers: '', token: '', body: '' };
function Tester() {
  const [q, setQ] = useStored('draft', BLANK);
  const [saved, setSaved] = useStored('saved', []);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('body');
  const [history, setHistory] = useStored('history', []);
  const field = (k) => ({ value: q[k], 'aria-label': k, onChange: (e) => setQ({ ...q, [k]: e.target.value }) });
  const request = () => {
    const query = new URLSearchParams(q.params.split('\n').filter(Boolean).map((l) => { const [k, ...v] = l.split('='); return [k, v.join('=')]; })).toString();
    const headers = Object.fromEntries(q.headers.split('\n').filter((l) => l.includes(':')).map((l) => { const [k, ...v] = l.split(':'); return [k.trim(), v.join(':').trim()]; }));
    if (q.token) headers.Authorization = `Bearer ${q.token}`;
    return { method: q.method, url: q.url + (query ? (q.url.includes('?') ? '&' : '?') + query : ''), headers, body: q.body };
  };
  const send = async () => {
    setBusy(true);
    setHistory([{ ...q, token: '', headers: '' }, ...history].slice(0, 15));
    try {
      const { method, url, headers, body } = request();
      // Sent by the browser itself, so no server or password is involved
      const own = new URL(url, location.origin).origin === location.origin;
      const start = Date.now();
      const r = await fetch(url, {
        method,
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(own && sessionStorage.pw && { 'x-app-password': sessionStorage.pw }), ...headers },
        body: method === 'GET' ? undefined : body || undefined,
        signal: AbortSignal.timeout(10000),
      });
      setRes({ status: r.status, ms: Date.now() - start, body: await r.text() });
    } catch (e) {
      setRes({ error: `Request failed: ${e.message}. The API may not allow browser requests (CORS).` });
    }
    setBusy(false);
  };
  const curl = () => {
    const r = request();
    const quote = (s) => `'${s.replaceAll("'", `'\\''`)}'`;
    return [`curl -X ${r.method} ${quote(new URL(r.url, location.origin).href)}`, ...Object.entries(r.headers).map(([k, v]) => `-H ${quote(`${k}: ${v}`)}`), r.body && `-H 'Content-Type: application/json' -d ${quote(r.body)}`].filter(Boolean).join(' ');
  };
  let body = res?.body;
  try { body = show(JSON.parse(body)); } catch { /* not JSON */ }
  return (<>
    <div className="row">
      <select {...field('method')}>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => <option key={m}>{m}</option>)}</select>
      <input {...field('url')} />
      <button className="btn" onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
    </div>
    <div className="tabs">{[['params', 'Parameters'], ['headers', 'Headers'], ['token', 'Authorization'], ['body', 'Body']].map(([k, label]) =>
      <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{label}{q[k] ? ' •' : ''}</button>)}</div>
    {tab === 'token' ? <input type="password" placeholder="Bearer token" {...field('token')} />
      : <textarea rows="7" placeholder={{ params: 'page=1', headers: 'Accept: application/json', body: '{"title":"Hello"}' }[tab]} {...field(tab)} />}
    <div className="row">
      <button onClick={() => setSaved([{ ...q, token: '' }, ...saved].slice(0, 20))}>Save request</button>
      <button onClick={() => navigator.clipboard.writeText(curl())}>Copy as cURL</button>
      <button onClick={() => { setQ(BLANK); setRes(null); }}>Reset</button>
    </div>
    {res && <><p className={res.status < 400 ? 'ok' : 'bad'}>{res.error || `Status ${res.status} in ${res.ms} ms`}</p>{body && <><Copy text={body} /><pre>{body}</pre></>}</>}
    <h3>History</h3>
    {!history.length && <p>Requests you send appear here.</p>}
    {history.map((h, i) => <div className="row" key={i}><button className="grow" onClick={() => setQ(h)}>{h.method} {h.url}</button></div>)}
    {history.length > 0 && <button onClick={() => setHistory([])}>Clear history</button>}
    <h3>Saved requests</h3>
    {!saved.length && <p>Save a request to reuse it here.</p>}
    {saved.map((s, i) => <div className="row" key={i}>
      <button className="grow" onClick={() => setQ(s)}>{s.method} {s.url}</button>
      <button onClick={() => setSaved(saved.filter((_, j) => j !== i))}>Remove</button>
    </div>)}
  </>);
}

function GraphQL() {
  const [query, setQuery] = useStored('gql', '{ notes { id title } }');
  const [vars, setVars] = useState('{}');
  const [out, setOut] = useState('Run a query to see the result.');
  const run = async () => {
    try { setOut(show(await api('/api/graphql', 'POST', { query, variables: JSON.parse(vars) }))); } catch (e) { setOut(e.message); }
  };
  return (<>
    <div className="row">
      <button onClick={() => setQuery('{ notes { id title } }')}>List example</button>
      <button onClick={() => { setQuery('mutation($t: String!) { addNote(title: $t) { id title } }'); setVars('{"t":"Hello"}'); }}>Add example</button>
    </div>
    <label>Query<textarea rows="6" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
    <label>Variables (JSON)<textarea rows="2" value={vars} onChange={(e) => setVars(e.target.value)} /></label>
    <button className="btn" onClick={run}>Run query</button>
    <pre>{out}</pre>
  </>);
}

function SpecPage({ code }) {
  const [text, setText] = useState('');
  const [lang, setLang] = useState('JavaScript');
  useEffect(() => { api('/api/openapi.json').then((s) => setText(show(s))).catch((e) => setText(e.message)); }, []);
  let spec = null;
  try { spec = JSON.parse(text); } catch { /* shown below */ }
  const output = spec?.paths ? generate(spec, lang) : '';
  return (<>
    <details><summary>OpenAPI 3 JSON (paste your own)</summary><textarea rows="10" aria-label="OpenAPI JSON" value={text} onChange={(e) => setText(e.target.value)} /></details>
    {!spec?.paths && text && <p className="bad">This isn’t valid OpenAPI JSON. Check the syntax and the paths field.</p>}
    {code ? <>
      <div className="row"><select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)}>{['JavaScript', 'Python', 'cURL'].map((l) => <option key={l}>{l}</option>)}</select><Copy text={output} /></div>
      <pre>{output}</pre>
    </> : Object.entries(spec?.paths || {}).flatMap(([path, ops]) => Object.entries(ops).map(([m, op]) =>
      <details key={m + path}><summary><b className="method">{m.toUpperCase()}</b> {path} {op.summary}</summary><pre>{show(op)}</pre></details>))}
  </>);
}

function Data() {
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState('');
  const [find, setFind] = useState('');
  const [error, setError] = useState('');
  const load = () => api('/api/notes').then((d) => setNotes(d.notes)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const change = async (...args) => {
    try { await api(...args); setError(''); setTitle(''); load(); } catch (e) { setError(e.message); }
  };
  return (<>
    <form className="row" onSubmit={(e) => { e.preventDefault(); change('/api/notes', 'POST', { title }); }}>
      <input aria-label="New note" placeholder="New note" value={title} onChange={(e) => setTitle(e.target.value)} required /><button className="btn">Add note</button>
    </form>
    <input aria-label="Search" placeholder="Search notes" value={find} onChange={(e) => setFind(e.target.value)} />
    {error && <p className="bad">{error}</p>}
    <table><tbody>{notes.filter((n) => n.title.toLowerCase().includes(find.toLowerCase())).map((n) =>
      <tr key={n.id}><td>{n.id}</td><td>{n.title}</td><td><button onClick={() => change(`/api/notes/${n.id}`, 'DELETE')}>Delete</button></td></tr>)}</tbody></table>
  </>);
}

function Monitor() {
  const [s, setS] = useState({});
  useEffect(() => {
    const load = () => api('/api/stats').then(setS).catch((e) => setS({ error: e.message }));
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  return <div className="cards">{Object.entries(s).map(([k, v]) => <div className="card" key={k}><h3>{v}</h3><p>{k}</p></div>)}</div>;
}

function App() {
  const [hash, setHash] = useState(location.hash);
  const [pw, setPw] = useState(sessionStorage.pw || '');
  useEffect(() => { const f = () => setHash(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const page = PAGES.find((p) => '#' + p[0] === hash);
  const views = { tester: <Tester />, graphql: <GraphQL />, docs: <SpecPage key="docs" />, code: <SpecPage key="code" code />, data: <Data />, monitor: <Monitor /> };
  return (<>
    <nav><a href="#"><b>API Studio</b></a>{PAGES.map(([id, title]) => <a key={id} href={'#' + id} aria-current={page?.[0] === id ? 'page' : undefined}>{title}</a>)}
      <input type="password" aria-label="App password" placeholder="App password" value={pw} onChange={(e) => { setPw(e.target.value); sessionStorage.pw = e.target.value; }} /></nav>
    <main>{page ? <><h1>{page[1]}</h1><p>{page[2]}</p>{views[page[0]]}</> : <Home />}</main>
    <footer>© 2026 @analyticswithharry</footer>
  </>);
}

createRoot(document.getElementById('root')).render(<App />);
