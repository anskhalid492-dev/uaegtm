# uaegtm.com

B2B sales intelligence for the UAE. See `CLAUDE.md` for product scope, UAE data rules, compliance and conventions.

**Deploy:** push to `main` → Cloudflare Workers Builds (connected to this repo) builds with OpenNext and deploys to the `uaegtm` Worker.

```
npm install
npm run lint && npx tsc --noEmit && npm run build:cf
```
