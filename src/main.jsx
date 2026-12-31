import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { generate } from './generate.js';
import './style.css';

const post = (url, data) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then((r) => r.json());
const show = (x) => JSON.stringify(x, null, 2);

function Tester({ start }) {
  const [method, setMethod] = useState(start.method);
  const [url, setUrl] = useState(start.url);
  const [body, setBody] = useState(start.body);
  const [out, setOut] = useState('Send a request to see the response.');
  const send = async () => {
    setOut('Sending…');
    try { setOut(show(await post('/api/send', { method, url, body }))); } catch (e) { setOut(e.message); }
  };
  return (<>
    <div className="row">
      <select aria-label="Method" value={method} onChange={(e) => setMethod(e.target.value)}>
        {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => <option key={m}>{m}</option>)}
      </select>
      <input aria-label="URL" value={url} onChange={(e) => setUrl(e.target.value)} />
      <button onClick={send}>Send</button>
    </div>
    <textarea aria-label="JSON body" rows="4" placeholder="JSON body" value={body} onChange={(e) => setBody(e.target.value)} />
    <pre>{out}</pre>
  </>);
}

function GraphQL() {
  const [query, setQuery] = useState('{ notes { id title } }');
  const [out, setOut] = useState('Run a query to see the result.');
  return (<>
    <p>Try: mutation {'{ addNote(title: "Hello") { id } }'}</p>
    <textarea aria-label="Query" rows="5" value={query} onChange={(e) => setQuery(e.target.value)} />
    <button onClick={() => post('/api/graphql', { query }).then((r) => setOut(show(r))).catch((e) => setOut(e.message))}>Run query</button>
    <pre>{out}</pre>
  </>);
}

function App() {
  const [tab, setTab] = useState('Tester');
  const [spec, setSpec] = useState(null);
  const [start, setStart] = useState({ method: 'GET', url: '/api/notes', body: '' });
  useEffect(() => { fetch('/api/openapi.json').then((r) => r.json()).then(setSpec).catch(() => {}); }, []);
  const tryIt = (method, url) => {
    setStart({ method, url, body: method === 'POST' ? '{"title":"Hello"}' : '' });
    setTab('Tester');
  };
  return (<>
    <h1>API Studio</h1>
    <nav>{['Tester', 'GraphQL', 'Docs', 'Client code'].map((t) =>
      <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</nav>
    {tab === 'Tester' && <Tester start={start} />}
    {tab === 'GraphQL' && <GraphQL />}
    {tab === 'Docs' && (spec ? Object.entries(spec.paths).flatMap(([path, ops]) => Object.entries(ops).map(([m, op]) =>
      <div className="row" key={m + path}>
        <span style={{ flex: 1 }}><b>{m.toUpperCase()}</b> {path}: {op.summary}</span>
        <button onClick={() => tryIt(m.toUpperCase(), path)}>Try it</button>
      </div>)) : <p>Loading the spec…</p>)}
    {tab === 'Client code' && <pre>{spec ? generate(spec) : 'Loading the spec…'}</pre>}
  </>);
}

createRoot(document.getElementById('root')).render(<App />);
