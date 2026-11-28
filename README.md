# robfold.dev

Source for [robfold.dev](https://robfold.dev): Rob's open-source skills and tools for AI coding agents.

- `skills.json` is the single list. The home pages (English and Korean), `/llms.txt`, `/skills.json`, and the sitemap are all generated from it.
- `scripts/build.mjs` writes the static site to `public/`.
- `src/worker.js` serves `public/` and handles the email subscribe and unsubscribe forms. Addresses live in a Cloudflare D1 table; see `migrations/` and the [privacy notice](https://robfold.dev/privacy/).

## Add a skill

1. Add an entry to `skills.json` with `repo`, `group`, `lang`, `en`, and `ko`. Set `install` only if the repo's README documents the command.
2. `npm run check` builds the site and runs the tests.

## Run it

```sh
npm install
npm run check
```

Deploys use Cloudflare Workers static assets (`npm run cf:deploy`).
