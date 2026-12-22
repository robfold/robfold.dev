# robfold.dev

Source for [robfold.dev](https://robfold.dev), Rob’s personal site and the STE-KO writing checker.

- `scripts/portfolio.mjs` renders the English and Korean home, case study, and checker. `skills.json` keeps the repository catalog. STE-KO is the only featured project.
- `scripts/build.mjs` writes the static site to `public/`.
- `tokens/robfold-tokens.css` is the shared color, type, and spacing layer. Pages default to `data-rf-scheme="warm-ink"` and `data-rf-mode="system"`.
- `src/worker.js` serves `public/` and handles the email subscribe and unsubscribe forms. Addresses live in a Cloudflare D1 table; see `migrations/` and the [privacy notice](https://robfold.dev/privacy/).

## Add a skill

1. For an archive page, add an entry to `skills.json` with `repo`, `group`, `lang`, `en`, and `ko`. Set `install` only if the repo's README documents the command.
2. `npm run check` builds the site and runs the tests.

## Run it

```sh
npm install
npm run check
```

Deploys use Cloudflare Workers static assets (`npm run cf:deploy`).
