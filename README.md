# Deployment Template Generator

A client-side tool for cloud engineers: fill out a form and instantly generate a
complete, paste-able **deployment prompt** to hand to an AI assistant (Claude or
any other) so it can deploy your app end-to-end.

No backend, no data leaves your browser — except optional calls to GitHub's
public API when you paste a public repo link (used to auto-detect the stack).

---

## Features

- **Live prompt generation** — the output updates as you type or toggle, no submit button.
- **8 app types** — React, Static site, TypeScript API, Node.js API, Python, Docker,
  plus **Frontend only** and **Backend only** for partial deploys. Each applies smart
  build / output / port defaults (your manual edits are never overwritten).
- **Paste-a-repo auto-detection** — paste a public GitHub repo and it auto-fills the
  project name, detects the app type, and reads the build command from `package.json`.
- **Smart dropdowns** — cloud provider, region, build command, and named ports
  (`80 — HTTP`, `443 — HTTPS`, `5432 — PostgreSQL`, …).
- **Public / private repo fields** — a private repo adds a credentials reminder to the prompt.
- **Domain & networking** — custom domain, DNS provider/record, static/elastic IP,
  feature toggles (SSL, CDN, WAF, VPC, load balancer, IPv6, …), and firewall ranges.
- **Section toggles** — include only the steps you want: install, build, env, deploy,
  rollback, health check, CI/CD, monitoring.
- **Readiness check** — a verdict bar (Ready / suggestions / needs attention) with an
  itemized checklist, so you confirm the prompt is correct before copying.
- **One-click copy** — with a graceful fallback if the clipboard API is blocked.
- Responsive two-column / single-column layout, dark theme.

---

## Tech stack

- React + TypeScript + Vite
- Tailwind CSS
- Pure client-side — no server required

---

## Getting started

Requires **Node.js 18+** and npm.

```bash
npm install      # install dependencies
npm run dev      # start the dev server → http://localhost:5173
```

### Other scripts

```bash
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build locally
```

---

## Project structure

```
src/
├── components/
│   ├── AppTypeSelector.tsx        # app-type pill selector
│   ├── ProjectFields.tsx          # project details + repo auto-detect status
│   ├── DomainNetworkingFields.tsx # domain, DNS, IP, networking toggles
│   ├── EnvVarsField.tsx           # env vars + extra instructions
│   ├── IncludeToggles.tsx         # which sections to include
│   ├── TemplateOutput.tsx         # output box, copy button, readiness check
│   └── ui.tsx                     # shared inputs (Combo, Select, Pill, …)
├── lib/
│   ├── appTypes.ts                # labels, defaults, dropdown options
│   ├── generateTemplate.ts        # builds the deployment prompt
│   ├── validateTemplate.ts        # readiness-check rules
│   ├── parseRepo.ts               # parse repo URLs / SSH / local paths
│   └── detectRepo.ts              # GitHub API stack detection
├── types/
│   └── index.ts                   # FormState and related types
├── App.tsx                        # state wiring
└── main.tsx
```

---

## Deploying this app

It builds to a static `dist/` folder, so it works on any static host
(Vercel, Netlify, GitHub Pages, S3 + CloudFront, etc.).

**Vercel** (config included in `vercel.json`):

```bash
npm i -g vercel
vercel          # preview deploy
vercel --prod   # production deploy
```

Or import the repo at [vercel.com/new](https://vercel.com/new) — it auto-detects Vite
(build `npm run build`, output `dist`).

**Any static host:** run `npm run build` and serve the `dist/` folder.

---

## Notes & limitations

- **Private repos**: auto-detection fills the project name only — reading private repo
  contents needs an access token, which the app intentionally does not handle. Set the
  app type manually (one click).
- **GitHub API rate limit**: auto-detection uses the unauthenticated API
  (~60 requests/hour per IP). If you hit the limit, the app falls back to name-only and
  tells you.
- **Monorepos**: detection reads the root `package.json`, so a monorepo whose frameworks
  live in sub-packages may classify as generic Node. Every detected field stays editable.
