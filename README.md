# API Studio
React and Node.js app: request tester, GraphQL, API docs, client code, data table and monitor.

## Run locally (Node.js 22+)
    npm install
    npm run dev
Open http://localhost:5173

## GitHub and Vercel
1. Create an empty GitHub repository, then in this folder:
       git init && git add . && git commit -m "First version"
       git branch -M main
       git remote add origin https://github.com/YOUR_NAME/api-studio.git
       git push -u origin main
2. In Vercel, import the repository.
3. Add the environment variable APP_PASSWORD (long and random), then deploy.
4. Type the same password in the app's top bar.

## Limits
- Notes are held in memory and will be lost. Add a database before storing real data.
- One shared password, no user accounts or rate limiting.
- The request tester runs in the visitor's browser. APIs that block browser requests (CORS) will fail.
- Photos load from Pexels.
