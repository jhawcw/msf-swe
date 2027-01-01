# MSF SWE — Preschool Finder

A Next.js App Router and TypeScript project using ECDA's
[Listing of Centres](https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view)
from data.gov.sg.

Current scope: project initialization and automated dataset ingestion.
Search, filters, comparison, UI components, and AWS infrastructure are not
implemented yet. Planned features are in [jason-specs.md](./jason-specs.md).

## Requirements

- Node.js 24 (`nvm use` if you use nvm).
- npm.
- Internet access for dependency installation and dataset synchronization.

## Getting started

```bash
npm ci
npm run data:sync
npm run dev
```

Open http://localhost:3000. The current page is a placeholder; it does not
display the dataset yet.

## Dataset synchronization

Run `npm run data:sync` from the project root to fetch all records using the
[data.gov.sg Datastore Search API](https://guide.data.gov.sg/developer-guide/dataset-apis/search-and-filter-within-dataset).
No manual CSV download or API key is needed for this endpoint.

The script:

- Requests pages of 100 records ordered by `_id`, advancing by the actual
  number returned until it reaches the reported total. Pages are spaced at least
  2.6 seconds apart to respect the public limit of four requests per ten seconds.
- Uses Zod to validate responses, required identity/address fields, and column
  types. All source columns are retained with their original names.
- Trims text and converts empty strings and `na` values to `null`. Postal codes
  remain strings, preserving leading zeroes.
- Saves `data/ecda-centres.json` with `datasetId`, `sourceUrl`, `retrievedAt`,
  `recordCount`, and the `centres` array.
- Uses a 30-second timeout per request and up to three attempts for HTTP 429/5xx,
  logging retries and honoring `Retry-After` (up to 60 seconds; longer waits fail
  explicitly). Without that header, rate-limit retries wait ten seconds and
  server-error retries use exponential backoff. Network/timeout failures exit
  immediately. The script fails explicitly on other HTTP/API errors,
  invalid data, duplicate IDs, incomplete pagination, or changing record counts.
- Replaces the snapshot through a same-directory atomic rename only after a
  complete successful fetch. On failure, it exits nonzero and preserves the
  previous snapshot. Rerun the command to retry.

The generated `data/` directory is ignored by Git. After cloning, run the sync
command to create it. Refreshes are manual command executions for now; no
scheduled refresh or per-user upstream request is implemented.

This is a current snapshot, not a historical archive. Even a stable total cannot
guarantee the upstream data did not change during pagination. Vacancy statuses
are not seat counts or booking guarantees; contact centres to confirm.
`retrievedAt` records download time, not the reference month for relative vacancy
columns. Month-label semantics must be established before those filters are built.

No database is needed for this initial read-only dataset. Future server endpoints
can filter and paginate the snapshot without sending the entire file to the
browser. For AWS, a packaged snapshot requires redeployment to refresh; S3 is an
alternative for refreshes independent of deployment. Do not rely on mutable
application files in serverless hosting.

## Checks

```bash
npm test
npm run lint
npm run format:check
npm run typecheck
npm run build
```

Vitest tests cover pagination, normalization, rate-limit retries, upstream failures, invalid records,
incomplete/duplicate pages, and snapshot persistence. Tests mock the upstream API
and do not require internet access.
Script tests also verify the output path, success logging, and failure exit code
without accessing the network or writing dataset files.
The script exports `runSync` for direct testing and executes it automatically
only when invoked as the command-line entry point.

## Code conventions

- Use arrow functions for all function implementations. ESLint rejects function
  declarations and traditional function expressions.
- Test files and supporting test files live in a `__tests__/` directory adjacent
  to the implementation they test.
  Test files do not define helper functions; inline setup and repeated code are
  acceptable. Framework callbacks remain necessary.
  Mock existing functions with `vi.spyOn` followed by `mockReturnValue`,
  `mockResolvedValue`, or `mockRejectedValue`, rather than `vi.mock`.
  Standalone injected dependencies can use `vi.fn`.
- Prettier uses a 140-column print width, single quotes for JavaScript/TypeScript,
  single quotes for JSX attributes, and no optional semicolons. JSON retains its required double quotes.
  Run `npm run format` to format files, or `npm run format:check` to check them.
  Git-ignored files (including personal `jason*` files and dataset snapshots) and
  the generated npm lockfile are excluded.
- TypeScript strict mode remains enabled. ESLint requires explicit parameter and
  return types on all functions, including callbacks; exported functions are
  checked as module boundaries too.
  `module: "preserve"` matches bundler-based execution and allows Next.js to use
  implicit module interoperability without the deprecated `esModuleInterop` option.
- Internal imports use `~/`, which maps to `src/`. Relative imports and the old
  `@/` alias are rejected by ESLint. Package imports and Node built-ins retain
  their normal names.
- Project-defined types live in `src/types/index.ts` and are imported with
  `import type`. The `Centre` type is inferred from the runtime Zod schema to
  keep validation and TypeScript types consistent.
- Next.js resolves the alias from `tsconfig.json`; Vitest configures the same
  alias for tests. The ingestion command uses `tsx` because native Node.js does
  not resolve TypeScript path aliases.

## Project structure

- `src/app/`: Next.js application shell.
- `src/lib/server/ecda.ts`: validation, pagination, and snapshot persistence.
- `src/scripts/sync-ecda.ts`: command-line entry point.
- `src/scripts/__tests__/sync-ecda.test.ts`: command-line success and failure tests.
- `src/lib/server/__tests__/ecda.test.ts`: focused ingestion tests.
- `src/types/index.ts`: centralized project type definitions.
- `data/ecda-centres.json`: generated local snapshot (not committed).

The project uses Tailwind CSS from the Next.js scaffold. shadcn/ui and other
feature-specific libraries will be added when their UI features are implemented.
