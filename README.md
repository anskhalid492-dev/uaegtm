# uaegtm.com

B2B sales intelligence for the UAE. See `CLAUDE.md` for product scope, UAE data rules, compliance and conventions.

**Deploy:** push to `main` → GitHub Actions (`.github/workflows/deploy.yml`) builds with OpenNext and deploys to the `uaegtm` Cloudflare Worker. Needs repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

```
npm install
npm run lint && npx tsc --noEmit && npm run build:cf
```
