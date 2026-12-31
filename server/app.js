import express from 'express';
import { buildSchema, graphql } from 'graphql';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import { fileURLToPath } from 'node:url';

// Demo data lives in memory and resets on restart. Replace with a database.
const notes = [{ id: 1, title: 'First note' }];
const add = (title) => {
  if (!title || notes.length >= 100) throw new Error('A title is required (limit 100 notes)');
  const note = { id: notes.length + 1, title: String(title).slice(0, 200) };
  notes.push(note);
  return note;
};

// gRPC service, reachable only from this machine
const def = protoLoader.loadSync(fileURLToPath(new URL('./notes.proto', import.meta.url)), { defaults: true });
const pkg = grpc.loadPackageDefinition(def).notes;
const rpc = new grpc.Server();
rpc.addService(pkg.Notes.service, {
  List: (_call, done) => done(null, { notes }),
  Add: (call, done) => {
    try { done(null, add(call.request.title)); }
    catch (e) { done({ code: grpc.status.INVALID_ARGUMENT, message: e.message }); }
  },
});
const client = new Promise((resolve, reject) => {
  rpc.bindAsync('127.0.0.1:0', grpc.ServerCredentials.createInsecure(), (err, port) =>
    err ? reject(err) : resolve(new pkg.Notes(`127.0.0.1:${port}`, grpc.credentials.createInsecure())));
});
const call = async (method, body) => {
  const c = await client;
  return new Promise((res, rej) => c[method](body, (e, out) => (e ? rej(e) : res(out))));
};

export const spec = {
  openapi: '3.0.3',
  info: { title: 'Notes API', version: '1.0.0' },
  paths: {
    '/api/notes': {
      get: { operationId: 'listNotes', summary: 'List notes', responses: { 200: { description: 'OK' } } },
      post: {
        operationId: 'addNote', summary: 'Add a note',
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { title: { type: 'string' } } } } } },
        responses: { 200: { description: 'OK' }, 400: { description: 'Bad request' } },
      },
    },
  },
};

const schema = buildSchema(`
  type Note { id: Int! title: String! }
  type Query { notes: [Note!]! }
  type Mutation { addNote(title: String!): Note! }
`);
const root = { notes: () => notes, addNote: ({ title }) => add(title) };

const app = express();
app.use(express.json({ limit: '100kb' }));
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(400).json({ error: e.message }));

// REST to gRPC gateway
app.get('/api/notes', wrap(async (_req, res) => res.json(await call('List', {}))));
app.post('/api/notes', wrap(async (req, res) => res.json(await call('Add', { title: req.body?.title }))));

app.post('/api/graphql', wrap(async (req, res) =>
  res.json(await graphql({ schema, source: req.body?.query ?? '', rootValue: root, variableValues: req.body?.variables }))));

app.get('/api/openapi.json', (_req, res) => res.json(spec));

// Request tester. Off on Vercel: an open proxy would let anyone send requests through your server.
app.post('/api/send', wrap(async (req, res) => {
  if (process.env.VERCEL && process.env.ALLOW_PROXY !== 'true') throw new Error('The request tester is disabled on this deployment');
  const { method = 'GET', url, body } = req.body ?? {};
  const target = new URL(url, 'http://127.0.0.1:3001');
  if (!['http:', 'https:'].includes(target.protocol)) throw new Error('Use an http or https URL');
  const start = Date.now();
  const r = await fetch(target, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: method === 'GET' ? undefined : body || undefined,
    signal: AbortSignal.timeout(10000),
  });
  res.json({ status: r.status, ms: Date.now() - start, body: (await r.text()).slice(0, 100000) });
}));

export default app;
