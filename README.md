# Feedback Radar

Upload real reviews or support tickets, inspect themes and low-rating patterns, review Gemini suggestions and export labelled feedback.

**[Live demo](https://feedback-radar-sigma.vercel.app)** · [Portfolio case study](https://palashverma.tech/projects/feedback-radar) · [All projects](https://palashverma.tech)

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Gemini](https://img.shields.io/badge/Gemini-API-8E75B2?logo=googlegemini&logoColor=white) ![License: MIT](https://img.shields.io/badge/License-MIT-lime.svg)

## The problem

Customer feedback is difficult to turn into priorities when themes, ratings and source comments are disconnected.

## Approach

Local CSV analysis computes themes, rating counts and monthly coverage with inspectable source references. Gemini classifies explicit batches of review excerpts and must return valid source keys and exact quotations. Human-reviewed labels can be applied before exporting. Keyword themes and model suggestions are disclosed as review aids rather than validated truth.

## Features

- Real CSV/TSV ingestion with text, ID, rating, date and product mapping
- Duplicate-ID detection, conflicting-record exclusions and row-level warnings
- Theme counts, low-rating review queues and monthly coverage
- Optional Gemini theme suggestions with validated source quotations
- Manual label corrections and full labelled/summary/exclusion CSV exports

## Tech stack

Next.js · TypeScript · Text Analysis · Gemini API · Evidence Validation

## Run it locally

Requires Node.js 24+ and pnpm.

```bash
pnpm install
cp .env.example .env.local   # add your Gemini API key
pnpm dev                     # http://localhost:3000
```

| Command | What it does |
|---|---|
| `pnpm dev` | Start the development server |
| `pnpm build` | Production build |
| `pnpm test` | Run the unit and route tests |
| `pnpm typecheck` | Type-check the project |

### Environment variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Required for the Gemini features. Get one at https://aistudio.google.com/apikey |
| `GEMINI_DETECTIVE_FALLBACK_MODEL` | Optional model override |
| `GEMINI_DETECTIVE_MODEL` | Optional model override |
| `GEMINI_EMBEDDING_MODEL` | Optional model override |
| `GEMINI_FALLBACK_MODEL` | Optional model override |
| `GEMINI_MODEL` | Optional model override |

The Gemini key is only read on the server; it is never sent to the browser.

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/neil856/feedback-radar&env=GEMINI_API_KEY)

## About

Built by [Palash Verma](https://palashverma.tech). It also runs inside the portfolio at [palashverma.tech/data/feedback](https://palashverma.tech/data/feedback).

Licensed under the [MIT License](LICENSE).
