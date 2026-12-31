import express from 'express';
import { buildSchema, graphql } from 'graphql';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

// Demo data lives in memory and resets on restart. Replace with a database.
const notes = [{ id: 1, title: 'First note' }];
let nextId = 2;
const add = (title) => {
  if (!title || notes.length >= 100) throw new Error('A title is required (limit 100 notes)');
  const note = { id: nextId++, title: String(title).slice(0, 200) };
  notes.push(note);
  return note;
};

// gRPC service, reachable only from this machine
const remove = (id) => {
  const i = notes.findIndex((n) => n.id === Number(id));
  if (i < 0) throw new Error('Note not found');
  return notes.splice(i, 1)[0];
};

const def = protoLoader.loadSync(fileURLToPath(new URL('./notes.proto', import.meta.url)), { defaults: true });
const pkg = grpc.loadPackageDefinition(def).notes;
const rpc = new grpc.Server();
rpc.addService(pkg.Notes.service, {
  List: (_call, done) => done(null, { notes }),
  Remove: (call, done) => {
    try { done(null, remove(call.request.id)); }
    catch (e) { done({ code: grpc.status.NOT_FOUND, message: e.message }); }
  },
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
    '/api/notes/{id}': {
      delete: { operationId: 'deleteNote', summary: 'Delete a note', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
  },
};

const schema = buildSchema(`
  type Note { id: Int! title: String! }
  type Query { notes: [Note!]! }
  type Mutation { addNote(title: String!): Note! removeNote(id: Int!): Note! }
`);
const root = { notes: () => notes, addNote: ({ title }) => add(title), removeNote: ({ id }) => remove(id) };

const app = express();
app.use(express.json({ limit: '100kb' }));
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(400).json({ error: e.message }));

// On Vercel, anything that writes or sends requests needs APP_PASSWORD
app.use('/api', (req, res, next) => {
  const password = process.env.APP_PASSWORD;
  if (req.method === 'GET' || (!password && !process.env.VERCEL)) return next();
  if (password && req.get('x-app-password') === password) return next();
  res.status(401).json({ error: 'Enter the app password (APP_PASSWORD) in the top bar' });
});

app.get('/api/stats', (_req, res) => res.json({
  uptimeSeconds: Math.round(process.uptime()), memoryMB: Math.round(process.memoryUsage().rss / 1048576),
  cpus: os.cpus().length, load: os.loadavg()[0].toFixed(2), node: process.version,
}));

// REST to gRPC gateway
app.delete('/api/notes/:id', wrap(async (req, res) => res.json(await call('Remove', { id: Number(req.params.id) }))));
app.get('/api/notes', wrap(async (_req, res) => res.json(await call('List', {}))));
app.post('/api/notes', wrap(async (req, res) => res.json(await call('Add', { title: req.body?.title }))));

app.post('/api/graphql', wrap(async (req, res) =>
  res.json(await graphql({ schema, source: req.body?.query ?? '', rootValue: root, variableValues: req.body?.variables }))));

app.get('/api/openapi.json', (_req, res) => res.json(spec));

// Request tester (protected by the password check above)
app.post('/api/send', wrap(async (req, res) => {
  const { method = 'GET', url, body, headers = {} } = req.body ?? {};
  const target = new URL(url, 'http://127.0.0.1:3001');
  if (!['http:', 'https:'].includes(target.protocol)) throw new Error('Use an http or https URL');
  const start = Date.now();
  const r = await fetch(target, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...headers },
    body: method === 'GET' ? undefined : body || undefined,
    signal: AbortSignal.timeout(10000),
  });
  res.json({ status: r.status, ms: Date.now() - start, body: (await r.text()).slice(0, 100000) });
}));

export default app;
