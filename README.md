# MSF SWE — Preschool Finder

A Next.js App Router and TypeScript project using ECDA's
[Listing of Centres](https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view)
from data.gov.sg.

Current scope: automated dataset ingestion, responsive preschool search, and
programme/month/vacancy and second-language/SPARK filters, centre details, and
comparison of up to three centres, and Terraform for a single Lightsail host.
Host scripts install Node.js 24/Nginx and deploy the application through systemd
and an HTTP reverse proxy. HTTPS on that host is not implemented yet.
Planned features are in [jason-specs.md](./jason-specs.md).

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

Open http://localhost:3000. Search by centre name, address, or postal code.
The interface uses a calm teal, sage, and warm-neutral theme, with accessible
native form controls and Lucide icons.

## Searching centres

- Search is case-insensitive partial matching across name, address, and postal
  code. Whitespace is trimmed and repeated whitespace is normalized.
- An empty search browses all centres. Results are sorted by name then source ID
  and paginated in groups of 12. Centres with missing names sort last.
  A stale page is clamped to the last available page.
- Search, page, and filters are stored in the URL, so reloads and browser navigation
  retain the selection. Search and filter changes reset the page. Pagination,
  search submissions, and area pills preserve active filters.
- Loading, no-match, and error states are explicit; failures offer a retry.
- `GET /api/centres?q=bedok&page=1` reads the local snapshot on the server and
  returns only centre summaries, counts, pagination, and source freshness.
  Queries over 120 characters or invalid page numbers return 400. Missing or
  invalid snapshots are logged and return 500, never empty success responses.
- For this small dataset, each request reads and validates the file. There is no
  process-level cache, so a successful sync is reflected on the next request.
  Browser data fetching uses SWR; API failures are not automatically retried.
  No requests are made to data.gov.sg during user searches.

## Programme and vacancy filters

- Select Infant care, Playgroup, Nursery 1/2, or Kindergarten 1/2. Month and
  vacancy controls are enabled only after selecting a programme.
- Choose the source's current month or one of its next six months, and optionally
  select `Available`, `Limited`, or `Full`. Each result shows the selected
  programme/month and its reported vacancy status.
- A programme selection includes only centres reporting one of these three statuses
  for that programme and month. `Not Applicable`, missing, or unrecognized statuses
  do not indicate programme support and are excluded. Browsing without filters
  still includes those centres.
- Months are relative to the source report, not today's calendar or the snapshot's
  download time. No calendar reference month is inferred. Statuses are indicative,
  not available seat counts or booking guarantees; contact the centre to confirm.
- Clear filters retains the search; Clear search retains filters. Explore all
  centres and Reset search clear both.
- Example: `GET /api/centres?q=woodlands&programme=infant&month=third_month&vacancy=Limited`.
  Programme values are `infant`, `pg`, `n1`, `n2`, `k1`, `k2`.
  Month values are `current_month` (default), `next_month`, `third_month`,
  `fourth_month`, `fifth_month`, `sixth_month`, and `seventh_month`.
  An omitted/empty programme means no programme filter; omitted/empty vacancy
  means any reported status. Invalid enums or month/vacancy filters without a
  programme return 400 before reading the snapshot. Response summaries include
  `vacancy` only when filtering a programme.

## Second-language and SPARK preferences

- These filters work independently of programme selection and combine with search,
  programme, month, and vacancy using AND. Changes reset pagination; search, area
  pills, pagination, and reloads retain all active preferences.
- Language refers specifically to `second_languages_offered`. Options are Chinese,
  Malay, Tamil, and Other languages (as reported). Pipe-separated entries are
  trimmed and matched as complete tokens, case-insensitively. Selecting Chinese
  does not match text such as `Others: ARABIChinese`.
- Other languages groups entries explicitly prefixed `Others:`; it does not
  attempt to infer individual languages from inconsistent free-text descriptions.
  Cards show the reported language entries so families can inspect those details.
- SPARK certified matches the source's `Yes`; Not SPARK certified matches `No`.
  Missing/unrecognized status is displayed as not reported and matches neither
  certification filter. All statuses includes those centres.
- Example: `GET /api/centres?q=woodlands&language=tamil&spark=yes`.
  Language values are `chinese`, `malay`, `tamil`, `others`; SPARK values are `yes`
  and `no`. Omitted/empty values mean no preference filter. Invalid values return
  400 before reading the snapshot.
- Response summaries include `languages` (reported entries, or an empty array)
  and `sparkCertified` (`true`, `false`, or `null` for not reported). Cards display
  both fields even without active filters. Clear filters clears all five filters
  while keeping the search; deselecting programme retains language and SPARK.

## Centre details, hours, and contacts

- Each card links to `/centres/:id`. The search query, page, and all filters travel
  with the URL; Back to results restores them, including after reloading details.
- `GET /api/centres/:id` reads the same validated snapshot and returns a single
  `centre`, `retrievedAt`, and `sourceUrl`. Invalid IDs return 400, an absent centre
  returns 404, and snapshot failures are logged and return 500. Responses use
  `Cache-Control: no-store`. No upstream request or database is needed.
- Details show the operator, address, postal code, languages, SPARK status,
  `weekday_full_day`, `saturday`, and `extended_operating_hours`.
  Hours are displayed as reported, without inventing Sunday/public-holiday hours.
  Missing values mean Not reported, not Closed; families should confirm with the
  centre.
- Contacts use `centre_contact_no`, `centre_email_address`, and `centre_website`,
  not the separate LifeSG enquiry fields. Valid numbers/emails provide `tel:` and
  `mailto:` links. Scheme-less websites gain `https://`; only HTTP(S) links are
  allowed. Malformed contact text remains visible with an explicit link-unavailable
  notice rather than becoming a clickable action.
- The source record's `last_updated` is separate from the snapshot download time.
  Both are labelled distinctly, with a link to the dataset.
- Loading, invalid-link, not-found, and error states are explicit. Transient
  failures offer Retry; invalid/missing centres offer Back to results.

## Comparing centres

- Select Add to comparison on centre cards. One centre can be shortlisted, but
  comparison requires two or three. At three, other unchecked cards are disabled;
  selected cards and the shortlist's remove buttons remain usable.
- The `compare` URL parameter stores distinct centre IDs in selection order, for
  example `compare=618,1221,1470`. Selection changes retain search, filters, and
  page; searches, area pills, pagination, and filter resets retain the selection.
  Clear selection removes only the selection. Reloads and detail-page return
  navigation retain it. The home link resets everything.
- `/compare` displays a side-by-side table of codes, operators, addresses, postal
  codes, second languages, SPARK certification, hours, contacts, and record dates.
  Differing rows have a highlighted background and a Different label. Language
  order and capitalization alone do not count as differences.
- Not reported remains unknown, not unavailable or uncertified. Valid contact
  links stay usable; malformed contact text has a link-unavailable notice.
  The table scrolls horizontally within its own keyboard-focusable region on
  narrow screens, rather than overflowing the page.
- `GET /api/centres/compare?ids=618,1221,1470` validates two or three distinct,
  positive integer IDs, reads one validated snapshot, and returns `centres`,
  `retrievedAt`, and `sourceUrl` in selection order. Search filters do not exclude
  selected centres from the comparison, so centres can be selected across areas.
  Invalid input returns 400 before reading; a missing centre returns 404 identifying
  its ID, never a partial success; snapshot failures are logged and return 500.
  Responses use `Cache-Control: no-store`.
- Loading, incomplete/invalid selections, unavailable centres, and transport
  errors are explicit. Users can remove selections or return to results;
  transient failures offer Retry. Search, details, and comparison share the
  client fetch/error handling.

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
columns. The interface therefore uses source-relative month labels.

No database is needed for this initial read-only dataset. Server endpoints
filter and paginate the snapshot without sending the entire file to the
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
npm run test:e2e
```

Run `npm run test:e2e:ui` to open Playwright UI mode, where you can select individual
tests, filter by desktop/mobile project, and inspect results interactively.

Vitest tests cover pagination, normalization, rate-limit retries, upstream failures, invalid records,
incomplete/duplicate pages, and snapshot persistence. Tests mock the upstream API
and do not require internet access.
Script tests also verify the output path, success logging, and failure exit code
without accessing the network or writing dataset files.
The script exports `runSync` for direct testing and executes it automatically
only when invoked as the command-line entry point.
Search tests cover matching, combined filters, filtered pagination, unsupported
programmes, query validation, snapshot corruption, and API errors.
Language tests check exact token matching and the Other languages group;
certification tests keep unknown/missing statuses distinct from uncertified.
Component unit tests in `src/components/__tests__/` stub SWR
with `vi.spyOn` to exercise data, loading, empty, and error states, plus search,
pagination, filter navigation/status display, reset, and retry interactions without network requests.
Vitest inlines the SWR package so its ESM exports can be spied on without
`vi.mock`; Next.js router/search contexts provide controlled navigation state.

Playwright journey tests live separately in `e2e/` and run on desktop and mobile
Chromium. A parent lands on the page, sees at least 12 centre cards, searches for
`PCF SPARKLETOTS PRESCHOOL @ WOODLANDS`, finds a matching centre, and reloads the
shareable URL. Focused assertions check centre names, addresses, postal codes,
important labels, placeholders, source links, and API parameters.
The displayed retrieval timestamp is checked against the Singapore date/time
format rather than a fixed value. There are no full-page snapshot assertions.
Additional journeys cover empty results, returning to all centres, and request
errors followed by a successful retry. Area-pill tests verify that clicking
Bedok, Woodlands, or Tampines updates the URL, input, and matching results, and resets
pagination when switching areas. The initial request is paused to assert
loading, then continued to the real API. The error journey aborts a request to
simulate a transport failure; no journey supplies fixture response data.
The vacancy journey verifies that Woodlands Blk 604 changes from Full in the
source's current month to Limited two months later for Infant care, filters to
Limited results, and restores filters after reload.
The preferences journey selects Tamil and SPARK certification, checks exclusion
of centres without Tamil, exercises a no-match certification choice, combines all
five filters, and checks card metadata, reload persistence, area pills, and reset.
They use the real Next.js API and local ECDA snapshot. Run `npm run data:sync`
before E2E tests (also in CI). The tests themselves make no upstream data.gov.sg
requests. Tests expect the known Woodlands Blk 604 centre to exist. Install
the browser once with `npx playwright install chromium`. The E2E runner reuses
the development server on port 3000 locally, or starts and stops one if needed.
CI always starts its own server.

Details unit tests cover the projected fields, contact-link validation,
missing values, invalid IDs, 404/500 responses, loading, retry, and back-link state.
The real-backend journeys in `e2e/centre-details/` open Woodlands Blk 604 from
filtered results, verify hours, direct contacts, links, and timestamps, reload
details, and return to the same filters. A missing-centre journey verifies the
API's 404 and recovery to the finder.
Comparison tests cover two/three-centre limits, duplicate/invalid IDs, selection
order, single-snapshot reads, missing-centre failures, row highlighting, language
ordering, selection persistence, and loading/error states. The real-data
`e2e/centre-comparison/` journeys select three Woodlands centres, enforce the cap,
retain selections across filters/areas/pages/reloads, compare language/contact
differences, remove a centre, and restore the search. A missing-centre journey
removes an unavailable selection and completes a valid comparison.

## AWS infrastructure

`infra/` provisions an Ubuntu 24.04 Lightsail instance in Singapore
(`ap-southeast-1a`), a static IPv4 address, its attachment, and the instance firewall.
This is the infrastructure-only stage: it does not upload the source or dataset,
install Node.js/Nginx, start Next.js, or configure certificates. An IP/URL output
does not mean the application is running. Local application behaviour is unchanged.

After apply, `scripts/bootstrap-lightsail.sh` installs Node.js 24 through the
NodeSource signed APT repository and Nginx from Ubuntu's repositories. Run it
only on the Ubuntu 24.04 instance, not on macOS. Through Lightsail browser SSH:

1. Run `nano bootstrap-lightsail.sh` in the instance terminal.
2. Paste the complete contents of `scripts/bootstrap-lightsail.sh`.
3. Save with Ctrl+O, Enter, then exit with Ctrl+X.
4. Run `sudo bash bootstrap-lightsail.sh`.

The script requires root, stops on errors, checks the Node.js major version,
validates Nginx configuration, enables its service, and checks local HTTP
connectivity. It can be rerun without replacing existing Nginx configuration.
The default Nginx welcome page should then be reachable through the static IP
over HTTP. This does not deploy Next.js or enable HTTPS; those are later steps.
Terraform does not run this script automatically, so applying the infrastructure
does not unexpectedly replace an existing instance to add bootstrap user data.

Prerequisites: Terraform 1.7 or later (below 2.0), AWS CLI v2, an authenticated AWS
profile with Lightsail provisioning permissions, and an appropriate spending alert.
The AWS provider reads your normal CLI credentials; no credentials or account IDs
are embedded in the configuration.

```bash
aws sso login --profile personal
export AWS_PROFILE=personal
aws sts get-caller-identity
terraform -chdir=infra init
terraform -chdir=infra fmt -check -recursive
terraform -chdir=infra validate
terraform -chdir=infra test -test-directory=__tests__
terraform -chdir=infra plan -out=tfplan
```

Tests use a mocked provider and make no AWS calls. They check that only TCP
22/80/443 are exposed, SSH is restricted to the Lightsail browser client, and
HTTP/HTTPS remain publicly reachable. The real plan uses AWS credentials but
does not create resources. Review the account, region, bundle, and planned
changes before applying the saved plan:

```bash
terraform -chdir=infra apply tfplan
terraform -chdir=infra output
```

The default `micro_3_0` bundle has 1 GB RAM and was listed at USD 7/month.
The account rejected creation of the 2 GB plan, so the default now targets the
next smaller plan; a successful plan does not guarantee AWS will allow creation.
If permitted by your account, override with `-var='bundle_id=small_3_0'` (2 GB,
listed at USD 12/month) or `-var='bundle_id=medium_3_0'` (4 GB, listed at USD 24/month).
On-instance Next.js builds may exhaust 1 GB RAM; the deployment script adds 2 GB
swap when no swap is active and gives the build a 1536 MB Node.js heap limit.
Swap can make builds slow and does not guarantee they will fit; a compatible
Linux build environment with more memory is an alternative. Verify current pricing,
taxes, and applicable usage charges before
applying. Resources begin incurring charges when created; stopping an instance
does not eliminate its charges, and an unattached static IP can incur charges.

If apply partially fails, keep the Terraform state and generate a fresh plan.
Terraform will retain successfully created resources (such as the static IP)
and plan the remaining changes. Do not reuse the previous saved plan after
state changes. If the smaller plan is also rejected, contact AWS Support about
the account restriction rather than repeatedly trying sizes.

No custom SSH key or IAM user is created. Lightsail uses its default regional
key, and port 22 allows only the `lightsail-connect` alias for browser SSH:
select the instance in the Lightsail console and choose Connect. Local SSH/SCP
is intentionally not enabled. Ports 80/443 are open to public IPv4 clients;
port 3000 is not. In the later deployment stage, Next.js should bind to
localhost behind Nginx. HTTPS will need a domain and certificate configuration.

Keep `.terraform.lock.hcl` committed. `.terraform/`, state, saved plans, and
local `.tfvars` files are ignored. State is local for this single-developer
assessment; retain it securely because Terraform needs it to manage/clean up
the resources. Do not edit the managed firewall in the console; change Terraform
and review a new plan instead.

After the demonstration, review and execute cleanup with the same profile:

```bash
terraform -chdir=infra plan -destroy
terraform -chdir=infra destroy
```

### Deploying the application

After bootstrap, run `scripts/deploy-lightsail.sh` on the instance through browser
SSH. The repository must be public, and the commit to deploy must already be
pushed to GitHub. Obtain its full SHA locally with `git rev-parse HEAD`; do not
expect uncommitted/unpushed changes to appear on the server.

1. In the instance terminal, run `nano deploy-lightsail.sh`.
2. Paste the complete contents of `scripts/deploy-lightsail.sh`, save and exit.
3. Run `sudo bash deploy-lightsail.sh <full-pushed-commit-sha>`.

The script registers a non-root `msf-swe` service account, clones the specified
commit under `/opt/msf-swe/app`, installs dependencies, retrieves/validates the
ECDA snapshot with the existing ingestion script, and builds Next.js. It manages
`/etc/systemd/system/msf-swe.service` and the Nginx `msf-swe` site, disables only
the expected default welcome-site symlink, and proxies HTTP to localhost:3000
with buffering disabled for streaming. App stdout/stderr goes to journald;
Nginx retains its normal access/error logs.

If no swap is active, it creates `/swapfile-msf-swe` (2 GB, mode 0600), enables it,
and adds its entry to `/etc/fstab`. Existing active swap is left alone. An
existing inactive file at that path stops deployment rather than being overwritten;
inspect it if recovering from an interrupted setup.

The final check uses bounded HTTP retries, including temporary 404 responses
during Nginx reload/startup, and parses JSON only after the HTTP request succeeds.
It requires the real search API through Nginx to return 12 centres
and a valid total. Then open the static IP over HTTP and check search, details,
and comparison. This is a public read-only demonstration, not an HTTPS deployment.
Next steps for production include a domain, certificate issuance/renewal, and
redirecting HTTP to HTTPS.

For subsequent deployments, rerun with a new pushed commit SHA. The script
refuses to overwrite tracked source changes or an unexpected repository.
It stops an existing app before replacing its dependencies/build; this simple
deployment incurs downtime and has no automatic rollback. Failed builds stay
explicitly failed and may leave the app stopped until a successful rerun.
Application deployment is separate from Terraform, so updating code does not
replace the Lightsail instance.

Useful instance-side checks:

```bash
sudo systemctl status msf-swe --no-pager
sudo journalctl -u msf-swe -n 100 --no-pager
sudo nginx -t
curl --fail http://127.0.0.1/api/centres
```

This single-host design intentionally has no database, load balancer, S3 bucket,
or container registry. It trades high availability and automatic scaling for a
small, understandable deployment. Production operation still needs HTTPS renewal,
appropriate log retention/monitoring, and an availability/scaling strategy.

## Logging

Server-side code and the ingestion script use the shared Winston logger in
`src/lib/server/logger.ts`. It emits JSON logs with a timestamp, severity, and
service name. Informational messages and warnings go to stdout; errors go to
stderr, ready for collection by a process manager or AWS CloudWatch.
Error metadata retains the error name, message, stack, and enumerable properties
such as filesystem error codes. No log files are written.
The centre search route logs the request method, path, and the
`q`/`page`/`programme`/`month`/`vacancy`/`language`/`spark`
parameters on entry, including requests that fail validation. Headers and
unrelated query parameters are not logged.
The details route logs the method, path, and centre ID only; contact fields and
carried search parameters are not logged.
The comparison route logs only the method, path, and selected IDs.

Use `logger.info`, `logger.warn`, or `logger.error(message, { error })` instead of
direct console calls; ESLint enforces `no-console`. Keep this Node-based logger
out of client components, and do not log credentials or complete dataset records.

## Code conventions

- Use arrow functions for all function implementations. ESLint rejects function
  declarations and traditional function expressions.
- Test files and supporting test files live in a `__tests__/` directory adjacent
  to the implementation they test.
  End-to-end user journeys are the exception and live in the root `e2e/` folder,
  under feature-specific subdirectories.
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
- Zod schemas live in `src/schema/index.ts`, separate from server logic.
  Shared dataset constants live in `src/constants/index.ts` so schemas do not
  depend on server modules.
- Next.js resolves the alias from `tsconfig.json`; Vitest configures the same
  alias for tests. The ingestion command uses `tsx` because native Node.js does
  not resolve TypeScript path aliases.

## Project structure

- `infra/`: Lightsail Terraform configuration, provider lockfile, and mocked firewall tests.
- `scripts/bootstrap-lightsail.sh`: Ubuntu-only installation and verification of Node.js 24 and Nginx.
- `scripts/deploy-lightsail.sh`: commit-pinned browser-SSH deployment, swap, systemd, Nginx, and API verification.
- `src/app/`: Next.js application shell.
- `src/app/api/centres/`: search API and adjacent tests.
- `src/app/api/centres/[id]/`: centre-details API and adjacent tests.
- `src/app/centres/[id]/`: shareable centre-details page.
- `src/app/api/centres/compare/`: batch comparison API and adjacent tests.
- `src/app/compare/`: shareable comparison page.
- `src/components/centre-search.tsx`: search interface.
- `src/components/centre-details.tsx`: operating hours, contacts, and details states.
- `src/components/centre-comparison.tsx`: side-by-side fields and differences.
- `src/components/centre-comparison-controls.tsx`: selection controls and shortlist.
- `src/components/__tests__/centre-search.test.tsx`: isolated component unit tests.
- `e2e/centre-search/`: search, empty-result, and error-recovery browser journeys.
- `e2e/centre-details/`: opening details, contact links, return navigation, and 404 recovery.
- `e2e/centre-comparison/`: shortlisting, comparison, and unavailable-centre recovery.
- `src/lib/client/`: shared centre fetchers and URL-based comparison selection.
- `src/lib/server/centres.ts`: snapshot validation and search.
- `src/lib/server/logger.ts`: shared structured Winston logger.
- `src/lib/server/ecda.ts`: pagination and snapshot persistence.
- `src/scripts/sync-ecda.ts`: command-line entry point.
- `src/scripts/__tests__/sync-ecda.test.ts`: command-line success and failure tests.
- `src/lib/server/__tests__/ecda.test.ts`: focused ingestion tests.
- `src/types/index.ts`: centralized project type definitions.
- `src/schema/index.ts`: centralized Zod validation and normalization schemas.
- `src/constants/index.ts`: shared dataset identifiers and programme/vacancy options.
- `data/ecda-centres.json`: generated local snapshot (not committed).

The project uses Tailwind CSS from the Next.js scaffold. Native buttons and
inputs and selects are sufficient for search and vacancy filters; shadcn/ui can be added for
more complex filter, sheet, and comparison components when those features arrive.
