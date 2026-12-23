# robfold.dev

Source for [robfold.dev](https://robfold.dev), Rob’s personal site and the STE-KO writing checker.

- `scripts/portfolio.mjs` renders the English and Korean home, case study, and checker. `skills.json` keeps the repository catalog. The home features STE-KO and intent-interview, with links to the skill list, Korean book club, and `llms.txt`. The STE-KO title opens its local page in the home’s language.
- `scripts/build.mjs` writes the static site to `public/`.
- `tokens/robfold-tokens.css` is the shared color, type, and spacing layer. Pages default to `data-rf-scheme="warm-ink"` and `data-rf-mode="system"`.
- `src/worker.js` serves `public/` and handles the email subscribe and unsubscribe forms. Addresses live in a Cloudflare D1 table; see `migrations/` and the [privacy notice](https://robfold.dev/privacy/).

## Add a skill

1. For an archive page, add an entry to `skills.json` with `repo`, `group`, `lang`, `en`, and `ko`. Set `install` only if the repo's README documents the command.
2. `npm run sync` downloads the READMEs for local skill pages and the home’s skill list. Without synced content, the list includes only the built-in STE-KO page.
3. `npm run check` builds the site and runs the tests.

## Run it

```sh
npm install
npm run check
```

Deploys use Cloudflare Workers static assets (`npm run cf:deploy`).
