# volcanic-admin, operational plan

Last updated: 30 December 2026, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 3.1, 3.2 and 3.3 closed, 1.1 done but for TypeScript 7; 28 December 2026, phase 3 from the code review; 2 December 2026, plan created.

## Context

`@volcanicminds/admin` 5.0.0 on branch `v5`, not published (npm `latest` is 0.4.2). The items
shared by the four packages (publication on npm, the fate of `main`) live in volcanic-backend's
`docs/TASKS_TO_DO.md`, items 1.1 and 1.2. Phase 2 holds engine ideas: candidates, unordered,
none committed until it is started. An idea that concerns a single consuming project belongs to
that project, not here.

### Decisions taken

- Publication on npm is all four packages together, or none (2 December 2026).

## Phase 1, maintenance

- [!] **1.1 Development majors.** TypeScript 7, ESLint 10, `globals` 17, Vite 8, Vitest 5. Blocked by:
  a `typescript-eslint` that accepts TypeScript 7. Verification: lint, tests, the library and demo
  builds and publint green, and the demo observed in the browser.
  - [x] TypeScript 6.0, ESLint 10.17, `globals` 17.15, Vite 8.4, `@vitejs/plugin-react` 6.4, Vitest 5.1.
    30 December 2026: lint clean, 408 tests, both builds without warnings, publint "All good!", the
    demo in Chrome without console errors.
  - [!] TypeScript 7: `typescript-eslint` 8.79.0 accepts `<6.1.0` (npm, 30 December 2026).
  - `eslint-plugin-react` stops at ESLint 9: its one rule in use, on `dangerouslySetInnerHTML`, is a
    `no-restricted-syntax` selector in `eslint.config.js`, seen to fail on a planted case.
- [ ] **1.2 Runtime majors.** React 19 (`^18.3.1`, 19.3.1), Refine 5 (`^4.57.0`, 5.0.12), Tailwind 4
  (`^3.4.17`, 4.3.5). Each changes what consumers install, so the cheapest moment is before 1.1 of
  the backend plan. Verification: the same checks as 1.1, plus the sample's admin observed in the
  browser at every viewport and theme.

## Phase 2, ideas

- [x] **2.1 Compact user identity in the topbar.** `firstName` and the abbreviated last name
  (`Mario R.`) instead of the full name. Verification: the topbar in the browser.
  - 30 December 2026: in Chrome the demo shows `Admin A.` in the topbar, and the full name and the
    email at the head of its menu. Without both names the username stands in, then the email
    (`test/ui/layout/identityName.test.ts`).
- [x] **2.2 Per-list count chip in the sidebar.** The total of records next to each resource,
  refreshed when its list opens, only if the count is cheap. Verification: the chip in the
  browser matches the list total after a create and a delete.
  - 30 December 2026: asked for by the project with `list.count`, off by default because the backend
    counts the table. In Chrome the chip of the brands and the total of the list both read 5, 6
    after a create and 5 after a delete; the text has a contrast of 4.7:1 in the light theme and
    5.8:1 in the dark one.
- [x] **2.3 Always-edit detail mode.** An opt-in where a resource has no read-only `show` view and
  `…/edit/:id` is the only detail screen. Verification: a resource with the option opens its rows
  in edit, one without keeps `show`.
  - 30 December 2026: asked for with `detail: 'edit'` on a resource; without the `update` capability
    it keeps the read-only page. In Chrome a brand of the demo opens in edit, a cancel gives the
    saved values back, a save stays on the record, clone and delete work from the header of the
    form; a vehicle, without the option, still opens in `show`. Cases in
    `test/engine/interpreter.test.ts` and `test/ui/generators/listActions.test.ts`.
- [x] **2.4 Per-field help tooltip.** An info icon next to a label that reveals the field's
  explanation, beside the inline `help` text. Verification: keyboard and pointer open it in the
  browser.
  - 30 December 2026: the `hint` of a field, in the form and in the show view. In Chrome on the demo
    it opens with the pointer (and stays while the pointer is on the text), with Tab and with a tap
    (touch events sent by script), closes with Escape and with a tap elsewhere; the icon is 24 px
    and named after its field. Not checked: a screen reader, a real touch screen.
- [x] **2.5 Translated screens.** The account, forgot-password and reset-password views, the
  fallback toasts of a failed action, the message of a field with no widget and Refine's own
  notifications (no `i18nProvider` is passed to Refine) are English literals. Verification: with
  the Italian dictionary, none of them shows English in the browser.
  - 30 December 2026: the views and the toasts of a failed action already read the dictionaries;
    Refine now does too (`useRefineI18n`), and so do a request that finds no backend and the page of
    a console that cannot start, which keeps the technical detail under the words. In Chrome, in
    Italian: save and delete toasts, account, forgot and reset password, and the page without a
    backend show no English besides that detail. 432 tests.
- [x] **2.6 Saveable column filters.** Column filters with named presets in `localStorage`.
  Verification: a saved preset survives a reload and applies in one click.
  - 30 December 2026: the Filters dialog names the filters in force, and each saved one is a chip in
    the toolbar; kept per device, resource and tenant (`src/ui/generators/presets.ts`). In Chrome:
    saved, page reloaded with the session state cleared, one click left the one draft vehicle out of
    five; removal takes chip and stored entry away. 438 tests.
- [x] **2.7 Dashboard widgets.** Chart and stat widgets that compose a landing dashboard from the
  manifest, where today dashboards are hand-built pages. Verification: a dashboard declared
  without custom code renders in the browser.
  - 30 December 2026: declared in the overrides (`dashboard`), since the backend emits only data:
    totals of a list and bars by enum, boolean or month, each opening the list it counts. In Chrome
    the demo dashboard renders at the home with no component written for it, the hidden vehicles (2)
    and the subscribers of November (2) open lists of two, and it holds in light, dark and at 375
    px. The demo data provider compared dates as numbers, now by their instant. 447 tests.
- [x] **2.8 Activity and audit log.** Optional generated tables for activity and change logs.
  Verification: a change made in the admin appears in the log with who and when.
  - 30 December 2026: the backend now reads its change log at `GET /change-log`, and the console
    draws it and the access and governance logs without overrides (`src/engine/systemResources.ts`).
    Observed in Chrome on the demo: a brand renamed in its form appears in the log as
    `admin@acme.example`, with the instant and `Name: ALFA ROMEO → ALFA ROMEO SPA`; 375 px without
    page scroll, console clean. Backend: 3 e2e tests on Postgres 18; admin: 453 tests.
- [x] **2.9 Hide the capabilities a widget already drives.** The upload and attachment routes an
  image widget calls appear as row actions too, and consumers exclude them by hand.
  Verification: a resource with an image widget shows no upload row action without exclusions.
  - 30 December 2026: an action on a route that `image.endpoints` of a field already names is left
    out of the buttons, whatever its params are called.
    Observed in Chrome on the vehicles of the demo, whose manifest now describes the image routes as
    a backend does: Publish, Archive, Edit and Delete on the row, no upload and no reorder, with no
    exclusion written.
- [x] **2.10 Status transitions declared once.** A block naming the status field and its
  transitions generates the row and bulk actions with their `visibleWhen`, in place of method,
  path, roles and enum repeated on every resource; the `status-workflow` component of
  `docs/ARCHITECTURE.md` does not exist. Verification: publish and archive on a
  sample resource from the block alone.
  - 30 December 2026: the `workflow` block of a resource (`src/engine/workflow.ts`) turns each
    transition into a row and bulk action on the route that writes the status, with its method, path
    and roles; whoever may not call that route gets none. Observed in Chrome on the vehicles of the
    demo, declared by the block alone: Archive then Publish on a row, each button only where the
    transition applies, then Archive on five selected rows, run on the four that were not archived.
    `docs/ARCHITECTURE.md` no longer names `status-workflow`.
- [x] **2.11 File widget.** The `file` type falls to a placeholder (`src/ui/widgets/inputs.tsx`):
  upload, a list with name, type and download link, a read-only fallback for media the browser
  cannot preview (HEIC). Verification: upload, list and download observed in the browser.
  - 30 December 2026: the `file` type has its own widget, `file-upload`
    (`src/ui/widgets/upload/FileUpload.tsx`), and lists its files with name, type, weight and
    download link in the form and on the detail page (`src/ui/widgets/files.tsx`); without an upload
    route it is a read-only list. An image the browser refuses to draw becomes an icon, in galleries
    and cards too. Observed in Chrome on the vehicles of the demo: a PDF, a PNG and a file named
    HEIC uploaded, listed and one removed, files staged on create and uploaded after the save, no
    sideways scroll at 375 px. The address behind the download link gave back the bytes uploaded;
    the click that saves the file to disk was not made. The HEIC was a placeholder, not a real
    photo. On create, an image removed from the gallery is no longer uploaded with the others.

## Phase 3, code review

The codes after each step (`AUTH-4`, `SAMPLE-16`) are those of the code review of 28 December 2026.
An item closes when the proof script gives the opposite outcome, the case is a test of the package
and the documentation states the rule. Each step names the defect it removes.

- [x] **3.1 Console side of the backend changes, and dependencies.** The console follows the
  external sign-in contract and reopens a detail page with fresh state. Verification: lint, tests
  and the builds green, the sign-in observed in the browser.
  - [x] AUTH-4: the return from an external provider carries a one-time `returnCode`, sent back with
    the next step.
  - [x] SAMPLE-16: a custom detail page is mounted again when the record id changes.
  - [x] PKG-6: Dependencies with known vulnerabilities (`vite`, `react-router`, `papaparse`) at
    their fixed versions.
  - [x] PKG-11: `SECURITY.md` and, where missing, `LICENSE`.
  - [x] PKG-13: `@types/node` at the major of the required engine.
  - The rest of the backend's contract the console follows: the refusals of the sign-in in words, the
    renewed refresh token and the ones a password change answers with, TOTP enrolment with the code
    alone, the `version` of a record as the condition of its save, a field that only the create or
    only the update takes.
  - Every field, icon button and dialog of the generated pages has a name, and an error is tied to
    its field.
  - 30 December 2026, in headless Chrome (the browser extension was not connected), on a real backend
    with a test provider: sign-in through the provider, a pending and a refused return, a `to` that
    leads out of the console, password change, TOTP on, off and at sign-in, a save, a save in
    conflict, a creation. The pages of the two demos at 375, 768 and 1280 px: no horizontal scroll,
    no control without a name; the focus goes back to the button that opened a dialog, after Escape
    and after a confirmation; a record opened from another one starts from its own values. `npm audit`
    from 28 advisories to none.
  - Not checked: a screen reader, a real provider.

- [x] **3.2 Targets, headings and Enter.** Every control has a target of 24 px at least (WCAG 2.5.8),
  every page and card a heading, and the code of a TOTP enrolment is confirmed with Enter.
  Verification: the demo in the browser, each control probed for the area that answers a click.
  - The checkbox and the switch keep their size and answer on a wider area; the title of a card is an
    `h2`, an `h1` on the sign-in, forgot-password and reset-password pages; the header of the column
    a list is sorted by carries `aria-sort`.
  - 30 December 2026, in Chrome at 1456 px: brands, vehicles, newsletter, users, company, account, the
    form of a vehicle, sign-in and forgot-password have no control under 24 px; before, the row
    checkboxes, the switches, the sort headers and the forgot-password link were. The cases are in `test/ui/accessibility.test.ts`.
  - Not checked: a screen reader.
- [x] **3.3 The Volcanic Minds logo as the default mark.** With no logo and no `appName` of the
  project, sign-in and sidebar show the square Volcanic Minds logo in place of the letter V; a
  project that gives its own name keeps its initial. Verification: the demo in the browser, sign-in,
  sidebar open and collapsed.
  - 30 December 2026: observed in Chrome in the three places, no console errors; the cases are in
    `test/ui/layout/brandMark.test.ts`.
