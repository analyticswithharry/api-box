# API Studio

Needs Node.js 22 or newer.

    npm install
    npm run dev

Open http://localhost:5173

| Tab / part | Inspired by | Where |
|---|---|---|
| Tester | Hoppscotch | POST /api/send |
| GraphQL | Hasura | server/app.js |
| REST to gRPC | gRPC-Gateway | /api/notes, server/notes.proto |
| Docs | Swagger UI | src/main.jsx |
| Client code | OpenAPI Generator | src/generate.js |

These are small first versions, not full equivalents. Data is in memory and resets on restart.

## Vercel

Run `npx vercel`. The request tester is disabled there unless ALLOW_PROXY=true.
Only enable it after adding sign-in. Add sign-in and a database before real use.
