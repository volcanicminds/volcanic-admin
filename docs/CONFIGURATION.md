# Configuration reference — `@volcanicminds/admin`

> **Exhaustive map of every configuration knob the engine currently exposes.**
> This is the *reference*; for the setup/plugin mechanics (how to pull the
> manifest, register widgets/views, ship plugins) see [`CONSUMING.md`](./CONSUMING.md).
>
> **Source of truth = code.** This document mirrors the types and behaviors in the
> files listed under [Keeping this in sync](#keeping-this-in-sync). If code and doc
> disagree, the code wins — and the doc is the thing to fix.

---

## 1. Mental model

The admin UI is fully **generated from a manifest** (`GET /admin/manifest`, emitted
by a `@volcanicminds/backend` app) and **customized by a hand-edited overrides
patch**. Nothing about the UI is written by hand per screen; you *tune* the
generated model.

```
BE schema ──emit──► manifest.generated.ts   (AUTO-GENERATED, never hand-edit)
                          │
      manifest.overrides.ts  (yours — merged by name at runtime)
                          │
                   mergeManifest()  ──► interpreted model ──► React views
```

**The split is strict: the BE emits DATA + STRUCTURE only** — fields
(`name`/`type`/`enum`/`relation`/`image`/`validation`), capabilities, search,
defaultSort. It never emits presentation or i18n text. **All presentation and
ordering live in the overrides**, in *ordered view blocks* (`list`/`form`). This
is why the generated file is safe to overwrite on every regeneration.

Three configuration surfaces, in order of how often you touch them:

| Surface | Lives in | Scope |
|---|---|---|
| **Manifest overrides** | `src/manifest.overrides.ts` (`ManifestOverrides`) | Per-resource / per-field / per-capability tuning. **99% of your work.** |
| **`<VolcanicAdmin>` props** | app entry (`main.tsx`) | App-wide: theme, branding, i18n, custom widgets/views/pages, toast position, routing. |
| **Plugins** | bundles passed to `plugins={[…]}` | Same as props, packaged for reuse across repos. See CONSUMING.md §3. |

### Ordering & the allowlist rule

Because presentation is authored as **ordered arrays** (`table.columns`,
`card.body`, `form.groups[].fields`), **the array order IS the render order** — you
reorder a field by moving its entry. And a **present array is the authoritative
allowlist**: a field not listed does not appear in that view. When a block is
*absent*, the engine derives a sensible default from the resource fields (schema
order, non-heavy types visible).

> This replaces the old behavior where reordering had no effect (the merge was
> by-name and preserved the generated field order regardless of override order).

### Regenerate or not?

Overrides deep-merge onto the generated manifest **by name, at runtime in the
browser**. So:

- **No regeneration needed** for anything that patches an *existing* resource,
  field, or capability, or that (re)orders a view: labels, groups, widgets, card/
  table/form layout & order, enum colors, `filterable`/`sortable`, capability
  icons, `cloneReset`, etc. → just edit `manifest.overrides.ts`.
- **Regeneration needed** (`volcanic-admin-pull`, see CONSUMING.md §1.1) only when
  the **structure** changes on the BE: a new field, a new route/capability, a new
  resource. Regeneration also refreshes the `GeneratedFieldMap` type (see §12) that
  powers field-name type-checking.

---

## 2. `ManifestOverrides` (top level)

Defined in `src/engine/merge.ts`. Every key is optional. Inside a deep-merged
patch, a property set to `undefined` is not an override, while any defined value
replaces the generated one, including `0`, `false`, `''` and `null`. Generic over a
field-map (`ManifestOverrides<FM>`) for typed field names (see §12); the default is
untyped.

```ts
export const overrides: ManifestOverrides = { … }
```

| Key | Type | Merge semantics |
|---|---|---|
| `i18n` | `Partial<{ defaultLocale, locales }>` | Shallow patch. |
| `auth` | `Partial<{ mode, endpoints }>` | Deep-merge. |
| `tenancy` | `Partial<{ mode, switchable, header, listEndpoint }>` | Shallow patch. |
| `enums` | `Record<string, EnumOption[]>` | Replaces the named shared enum. |
| `groups` | `GroupSpec[]` | Merge by `name`, append new. Sidebar sections. |
| `cardDefaults` | `{ cardColumns?, cardMinWidth?, cardMaxWidth? }` | Card sizing applied to every resource with a card layout that sets **none** of its own card sizing. |
| `dashboard` | `DashboardSpec` | The landing page: totals and charts of the lists (see §6.1). |
| `resources` | `Record<name, ResourceOverride>` | Patch resources by name (see §3). |
| `addResources` | `ResourceSpec[]` | Append resources absent from the generated manifest. |
| `excludeResources` | `string[]` | Drop resources from the panel (still live on the BE). |

**The logs of the backend.** `changeLog` (what the tracked routes changed), `governanceLog`,
`accessLog` and `systemAccessLog` arrive in the manifest of whoever may read them and are drawn
without a line of overrides (`src/engine/systemResources.ts`): newest first, who and when before
the ids, a filter on the period and on the outcome or the operation. The project's overrides win
over each of these defaults, and `excludeResources: ['changeLog']` removes a log from the panel.

**Sidebar groups** (`GroupSpec`): `{ name, label (i18n key), icon?, order? }`. The
`icon` is a mapped name — see [Icons](#8-icons).

---

## 3. `ResourceOverride` / `ResourceSpec`

`ResourceOverride` (in `merge.ts`) is `Partial<ResourceSpec>` minus `name`,
`fields`, `capabilities`, `list`, `form`, plus the field/capability patch helpers
and the two ordered view blocks. `ResourceSpec` (in
`src/engine/types/manifest.ts`) is the full resource shape. Everything below is
settable from `resources[name]`.

### 3.1 Identity & routing

| Key | Type | Notes |
|---|---|---|
| `icon` | `string` | Sidebar icon (mapped name, see §8). |
| `group` | `string` | Sidebar group name. |
| `order` | `number` | Sort order within the group. |
| `idField` | `string` | Primary key field (default `id`). |
| `titleField` | `string \| string[]` | Field(s) for record titles/references; an array is space-joined. |
| `subtitleField` | `string \| string[]` | Secondary display field(s). |
| `label` | `{ singular, plural }` | i18n keys. Usually auto-emitted. |
| `singleton` | `boolean` | One fixed record (no list/:id); renders `SingletonView`. |
| `tenantScoped` | `boolean` | Row belongs to a tenant (multi-tenant). |
| `softDelete` | `boolean` | Delete is a soft-delete on the BE. |
| `defaultSort` | `{ field, order }[]` | Initial sort. |
| `search` | `{ fields: string[], operator? }` | Presence enables the global search box (OR across `fields`, dot-notation allowed). |
| `detail` | `'show'` \| `'edit'` | The screen a record opens in. Default `'show'`, the read-only page with its button to edit. With `'edit'` the form is the only detail screen: rows and cards open it, `show` does not exist, a save stays on the record, and the header of the form carries what the read-only page would (system fields, custom row actions, clone, delete), as long as nothing is being edited. Whoever has no `update` capability keeps `show`. Ignored on a singleton. |
| `clonable` | `boolean` | Show a "Clone" button on the detail screen (opens create pre-filled). Defaults **true** wherever the resource has `create`; set `false` to hide. |
| `cloneReset` | `Record<string, unknown>` | Field values **forced** on a cloned record over the copied ones (e.g. `{ status: 'draft' }`). Keys are form field names — the *foreign key* for relations. |
| `views` | `{ list?, create?, edit?, show? }` | Each is `'auto'` or a **componentId** registered via `overrides.view` / a plugin. Replaces the default generator for that screen. A resource has a detail page only with a `read` capability or a `show` componentId: without one, its list rows open nothing and offer no detail button, and a save that would land on the detail goes back to the list. |

**Clone behavior:** the seed copies every writable form field of the source record;
it **skips** read-only fields and image/file fields with their own upload endpoints
(binaries aren't cloned by copying values). Relations map to their foreign key. The
user reviews and saves, so unique fields (e.g. name) are corrected before insert.

### 3.2 Collection view — `list` (`ListViewSpec`)

The list screen has a shared toolbar (search / sort / filter / pagination) plus two
interchangeable **layouts**: a `table` and a `card` grid.

```ts
list: {
  layouts?: ('table' | 'card')[]     // >1 → a layout toggle appears in the header
  defaultLayout?: 'table' | 'card'   // falls back to layouts[0], else 'table'
  sort?: string[]                    // "sort by" options, in order (a relation
                                     //   tie-breaks by the row title). Absent →
                                     //   the sortable fields.
  count?: boolean                    // the total beside the resource in the sidebar
  table?: { columns?: ColumnSpec[] } // ordered allowlist of columns
  card?: CardViewSpec                // card-grid layout + field slots
}
```

**`count`** is off by default because it is not free: the backend counts the whole table once
when the console opens and once each time the list does. Ask for it on the resources whose
count is cheap. The number is the total of the list with no filter; a create or a delete made
in the console updates it, a change made elsewhere shows when the list opens again. A resource
without a `list` capability, or a `singleton`, shows none.

**`ColumnSpec`** — a table column referencing a field by name + table-only
presentation:

| Key | Type | Notes |
|---|---|---|
| `field` | `string` | Field name. Required. |
| `label` | i18n key | Per-view header override (falls back to the field label / `field.<res>.<name>`). |
| `align` | `'left' \| 'center' \| 'right'` | Column alignment. |
| `width` | `number` | Column width px. |
| `full` | `boolean` | The whole value. By default an id column (`id`, any `uuid` field, or a `string` field named `*Id` that is not a relation) shows the last 8 characters of an id longer than 12, with the whole value on hover and a copy button. |

> `columns` present → **only** the listed columns show, in that order (allowlist).
> Absent → derived: non-heavy, non-write-only fields in declaration order. A column
> is sortable when the field is `sortable` (default true for non-relation/json).

**`CardViewSpec`** — the card grid. Two mutually-exclusive sizing modes: **fixed
columns** (`columns`) or **fluid width** (setting `maxWidth` switches to fluid — it
wins over `columns`).

| Key | Type | Notes |
|---|---|---|
| `minWidth` | `number` | Fluid mode: min card px width (default 240). |
| `maxWidth` | `number` | Fluid mode: max card px width. **Setting this enables fluid mode** — cards auto-fill/wrap, capped, centered. |
| `columns` | `number` | Fixed max columns (responsive up to this; default 3). Ignored if `maxWidth` set. |
| `align` | `'left' \| 'center'` | Card content alignment (title/subtitle/chips). Default `left`. |
| `highlight` | `string` (field) | Boolean field → "featured" card (accent ring + ⭐ badge). |
| `image` | `string` (field) | Image field for the cover carousel. Default: first image field. |
| `title` | `string \| string[]` (field(s)) | Card title. Default: resource `titleField`. Array → space-joined. |
| `subtitle` | `string \| string[]` (field(s)) | Card subtitle. Default: resource `subtitleField`. |
| `badges` | `string[]` (fields) | Enum fields rendered as chips, in order. Default: the enum fields among the columns. |
| `body` | `CardBodySpec[]` | Extra labeled info rows, in order. |

**`CardBodySpec`**: `{ field, label? }` — a labeled key/value row in the card body.

> The card slots are **explicit** now (there is no auto-detected "primary numeric
> field" — put such a value in `body`). Every slot is optional and falls back as
> noted above, so a bare `card: {}` still renders title/subtitle/badges from
> defaults.

### 3.3 Form (create/edit) + show — `form` (`FormViewSpec`)

The form and the read-only show view share this block for layout coherence.

```ts
form: {
  columns?: number                   // default grid columns 1–4 (default 2)
  groups?: {                         // ordered sections
    name: string                     //   'default' → rendered headerless
    label?: string                   //   i18n key (falls back to group.<name>)
    columns?: number                 //   override the form default for this group
    fields: FormFieldSpec[]          //   ordered allowlist of fields
  }[]
}
```

**`FormFieldSpec`** — a field placed in a group + form-only presentation:

| Key | Type | Notes |
|---|---|---|
| `field` | `string` | Field name. Required. |
| `label` | i18n key | Per-view label override. |
| `widget` | `string` | Widget id — see §7. `'auto'` or a registered/built-in id. |
| `colSpan` | `number` | Columns the field spans in the grid (capped at the group/form columns). `image`/`richtext` always span the full row. |
| `colStart` | `number` | Force the field to start at this **1-based** grid column (md+, capped at the grid width). Leaves the earlier cells of the row empty and breaks to the next row when that column is already taken — used to align columns / break a row deliberately. |
| `rowSpan` | `number` | Make the field span this many grid **rows** (md+) — e.g. a tall textarea sitting beside several stacked single-row fields in another column. |
| `visibleOn` | `'create' \| 'edit'` | Draw the field in one mode only (omitted = both). It cannot make a write take a field: see `form` in §4. |
| `placeholder` | i18n key | |
| `suggestions` | `(string \| number)[]` | Non-binding suggestions for the `combobox` widget (editable dropdown). |
| `rows` | `number` | Visible text rows for the `textarea`/`richtext` widgets — the editing height of the field, unrelated to `rowSpan` (grid cells). Default: 8 rows for `richtext`, 4 for a textarea. |
| `maxRows` | `number` | Height ceiling of the `richtext` editor, in text rows: past it the editor scrolls its own content instead of growing, which is what keeps its toolbar on screen while writing a long text. Defaults to `rows`, so a declared height behaves like a textarea's (that height, then scroll); with neither, 20 rows. Also hard-capped at 70vh so the editor always fits the window. |
| `toolbar` | `RichTextAction[]` | Toolbar actions of the `richtext` widget. Unset = all. Ids: `bold`, `italic`, `underline`, `strike`, `h2`, `h3`, `bulletList`, `orderedList`, `blockquote`, `link`, `clearFormat`, `undo`, `redo`. Order/grouping follow the widget, not the array; dividers adapt to the subset. **Every enabled action must survive the server's HTML sanitizer** — one whose markup the server strips silently discards the author's work on save. |
| `featureFrom` | field name | For the `tags` widget: a **sibling field** whose selected option decides which option group the menu surfaces first (the sibling's option declares the target via `EnumOption.linkedGroup`). Every degenerate case — no sibling, sibling empty, sibling filled *after* the tags, value outside its option set — behaves identically: nothing is featured and the groups list alphabetically. Featuring reorders and marks; it never filters, so no option is ever out of reach. |
| `freeText` | `'off' \| 'verbatim' \| 'slug'` | For the `tags` widget: what Enter does with text that is not in the option set. `verbatim` (default) stores it as typed — right when the option values are codes the frontend maps to labels, since a free tag has no mapping to lose. `slug` folds it to `snake_case`. `off` accepts option values only. Typing a label that **does** exist always stores that option's value, never the text. |

> `groups` present → **only** the listed fields show, grouped and ordered as
> written (allowlist). Absent → a single headerless `default` section with all
> fields in declaration order, except that the tall controls (`text`, `textarea`,
> `richtext`, `json`, `image`, `file`) follow the short ones, so they never break a
> pair of one-line fields.

**Runtime behavior (not configurable).** The create/edit form and the show view
share a **sticky title + actions toolbar** that stays pinned flush under the app
topbar while the record scrolls, so Save / Edit / Delete stay reachable on long
forms. Saving an **edit** redirects to the record's **detail (show)** view (not
the list), keeping context. `readOnly` fields (including output-only fields the
BE marks read-only) render disabled on edit, are left off the create form (they
have no value before the record exists) and are never submitted, with one
exception: a numeric read-only `version` goes back with every edit as the
condition of the save. The backend answers 409 `VERSION_CONFLICT` when somebody
changed the record since the form was filled, and the form stays open with what
was written. A route of a project that describes such a field must accept
`version` in its update body, or leave it out of the response. A page that
throws while rendering shows a translated error inside the main area
(`error.page`, `error.pageHint`); the menu and the header keep working, and
moving to another page clears it.

The show view lays the same groups and columns out as a description list: each
label beside its value, except prose, images and a filled JSON map, which keep
the label above. `id`, `createdAt` and `updatedAt` appear in the meta strip
above the fields, `writeOnly` fields not at all, and empty fields stay hidden
behind a "Show empty fields (n)" toggle (a false boolean or a zero is a value).
Past the first three custom row actions, the rest go into an "Actions" menu.

### 3.4 Fields & capabilities (patch helpers)

| Key | Type | Notes |
|---|---|---|
| `fields` | `Record<name, FieldOverride>` | Patch a field's **intrinsics** by name (deep-merge). See §4. |
| `addFields` | `FieldSpec[]` | Add fields absent from the generated manifest. |
| `excludeFields` | `string[]` | Remove fields by name. |
| `capabilities` | `Record<name, CapabilityOverride>` | Patch a capability by name (deep-merge); **unknown names are added**. See §5. |
| `workflow` | `StatusWorkflow` | The transitions of a status field, declared once. See below. |
| `excludeCapabilities` | `string[]` | Remove capabilities by name. Exclusion wins: a `capabilities` patch for an excluded name is ignored, never added back. |

**Status transitions** (`workflow`): each one becomes a row and bulk action, offered only on the
records it applies to.

```ts
workflow: {
  field: 'status',
  transitions: {
    publish: { to: 'published', icon: 'check' },
    archive: { to: 'archived', from: ['draft', 'published'], icon: 'archive', confirm: true }
  }
}
```

- `from` is the value, or the values, the status may start from; without it, any value but `to`.
- `label` defaults to `action.<resource>.<transition>`; `icon`, `confirm`, `confirmText` and
  `target` (default `['row', 'bulk']`) are those of an action (§5).
- Method, path and roles are those of the route that writes the status, the capability named as
  the field: a volcanic backend names `PATCH /vehicles/:id/status` `status`. `via` names another
  one, `via: 'update'` where only the record's own update route writes it: the body then carries
  the status alone, so that route has to accept a partial body.
- The transitions take the place of the bare `status` action. Whoever may not call the route gets
  none, because the manifest leaves the capability out for them.
- The block decides what is offered, not what is allowed: refusing a transition is the backend's.

---

## 4. `FieldOverride` / `FieldSpec`

A field is **DATA + STRUCTURE only** — the intrinsic semantics of the field,
shared by every view. Presentation and ordering are NOT here; they live in the
`list`/`form` view blocks (§3.2/§3.3). `FieldSpec`:

| Key | Type | Notes |
|---|---|---|
| `type` | `FieldType` | `string`, `text`, `textarea`, `richtext`, `integer`, `number`, `boolean`, `date`, `datetime`, `enum`, `relation`, `email`, `url`, `uuid`, `json`, `image`, `file`. `textarea` = plain multi-line; `richtext` = HTML rich-text editor. The backend infers only `string`, `integer`, `number`, `boolean`, `date`, `datetime`, `enum`, `email`, `url`, `uuid`, `json` from the JSON Schema (a list of strings is an `enum` with `multiple`, any other list or object is `json`); `text`, `textarea`, `richtext`, `relation`, `image` and `file` come from overrides alone, because a schema cannot tell them from a string or an object. The same 17 members in the backend generator and in `manifest.v2.schema.json`. |
| `label` | i18n key | Default label for all views (a view entry may override it). |
| `required` | `boolean` | Client `required` rule + `*` marker. |
| `readOnly` | `boolean` | Excluded from the write payload; shown read-only on edit, absent from the create form. |
| `form` | `{ visibleOn?: 'create' \| 'edit' }` | The only write that takes the field, as the backend describes it from the two request bodies. On the other write the field is never sent; the edit form shows it read-only, the create form leaves it out. The interpreter exposes it as `settableOn`. |
| `writeOnly` | `boolean` | Present in the write body, never read/listed (e.g. password). Excluded from table columns and bulk export/import, and from the body when it is blank. |
| `nullable` | `boolean` | |
| `default` | `unknown` | Create-form default value. |
| `help` | i18n key | Helper text under the input. |
| `hint` | i18n key | A longer explanation behind an info icon beside the label, in the form and in the show view. It opens with the pointer, the keyboard focus or a tap, and Escape closes it. Keep what is needed to fill the field in `help`, which is always in sight. |
| `enum` | `EnumOption[]` | Inline options (alternative to `enumRef`). |
| `enumRef` | `string` | Reference a shared enum in `Manifest.enums`. |
| `multiple` | `boolean` | The value holds several enum values (an array column such as Postgres `text[]`): one badge per value, filtered with `overlap` instead of `in`. The backend describes every list of strings this way, with options only when its items declare an `enum`. With no `form.widget`, the form uses `multiselect` when there are options and `tags` (values typed one by one) when there are none; an open list has no filter facet, since it has nothing to tick. See §7.1. |
| `display` | `'changes'` | How a `json` value is read back: a list of `{ key, old?, new?, redacted? }` drawn one line per field, `Price: 10 → 12`, under the labels of the resource named by the record's `entityName`. Set on `changeLog.contents` by default. |
| `relation` | `RelationSpec` | See §4.1. |
| `image` | `ImageSpec` | See §4.2. |
| `validation` | `ValidationSpec` | See §4.3. |
| **capabilities** | | *(semantic, shared by table + card + filters)* |
| `filterable` | `boolean` | Enable in the Filters panel (Dialog). |
| `sortable` | `boolean` | Sortable (table header + "sort by"). Default: true for non-relation/json. |
| `operators` | `FilterOperator[]` | Which operators the filter offers (see §6). |

### 4.1 `RelationSpec`

| Key | Type | Notes |
|---|---|---|
| `resource` | `string` | Target resource name. |
| `kind` | `'many-to-one' \| 'one-to-many' \| 'many-to-many'` | BE emits this "magro" — often filled here. |
| `titleField` | `string` | Field used to label options (also drives sort/tie-break). |
| `foreignKey` | `string` | The **writable key** the form binds to (e.g. `brandId`). The relation object itself is output-only. |
| `inverse` | `string` | Inverse side name. |

> The interpreter makes a relation field inherit `readOnly`/`required` from its
> `foreignKey` — necessary because the relation object is output-only.

### 4.2 `ImageSpec` (`type: 'image' \| 'file'`)

| Key | Type | Notes |
|---|---|---|
| `multiple` | `boolean` | Gallery vs single. |
| `ordered` | `boolean` | Drag-to-reorder gallery. |
| `fit` | `'cover' \| 'contain'` | Preview fit: `cover` fills/crops (photos, default); `contain` shows the whole image + padding (logos). |
| `cover` | `'first' \| 'flag'` | `first` → first image is the cover; `flag` → per-image `isCover`. |
| `altField` | `string` | Field holding alt text. |
| `accept` | `string[]` | Accepted MIME types. |
| `maxSize` | `number` | Max bytes, checked after `resize`. |
| `resize` | `ImageResizeSpec` | Client-side downscale and conversion before upload, off unless `resize.enabled`: `{ enabled?, format? ('webp' \| 'jpg' \| 'png'), width?, height?, quality?, reSample?, sharpen?, bgColor?, upscale?, keepIfLarger?, skipUnder? }`. A convenience, not an enforcement: hard limits belong on the server. |
| `endpoints` | `{ upload?, reorder?, update?, remove? }` | Each `{ method, path }`. **Presence of `upload` enables real REST multipart upload + DnD**, and the field is managed out-of-band → **excluded from the form body**. The capabilities of the same routes are not offered as actions, with no exclusion to write. |
| `storage` | `'folder' \| 's3' \| string` | Storage backend hint. |

**The value of a `file` field** is an address or `{ id, url, name?, type?, size? }`, or a list of
either with `multiple`. Without a `name` the last segment of the address is shown; `filename`,
`mimeType` and `mimetype` are read too. Lists, detail pages and the form show each file with its
name, type, weight and a download link; the form adds upload and removal when `endpoints.upload` and
`endpoints.remove` exist, and stays a read-only list without them. The upload answers with the whole
list, the record that holds it, or the file just written; the removal path names the file `:fileId`
(`/vehicles/:id/documents/:fileId`). The link opens the address as it is, with no token: a private
file needs a signed address. A file on another origin opens in a tab instead of being saved, unless
the server sends `Content-Disposition: attachment`.

An image the browser cannot draw (HEIC outside Safari) becomes an icon, in `image` and in `file`
fields alike, with the download link on the detail page.

### 4.3 `ValidationSpec`

`required`, `min`, `max`, `minLength`, `maxLength`, `pattern`, `step`. Turned into
react-hook-form rules (`toRules`); the messages are `validation.required` and
`validation.pattern`, the bounds show as `≥ n`, `≤ n`, `min n`, `max n`.

### 4.4 `EnumOption` + color palette

`{ value, label (i18n key), color? }`. A **named** `color` renders a soft colored
chip; any other value → neutral chip + color dot. Named palette (from
`display.tsx`):

`slate` · `gray` · `red` · `orange` · `amber` · `yellow` · `green` · `emerald` ·
`teal` · `blue` · `indigo` · `violet` · `purple` · `pink` · `rose`

> **The field carries no `list`/`form` presentation object.** Column alignment/width
> live on `ColumnSpec` (§3.2), widget/colSpan/colStart/rowSpan/group live on
> `FormFieldSpec` (§3.3),
> and "is this a column / in the form" is decided by *membership* in those ordered
> arrays (the allowlist rule) — not by a `visible` flag.

---

## 5. Capabilities & actions (`CapabilitySpec`)

A capability is an executable verb bound to a real endpoint, with its own roles.
The same shape covers **CRUD verbs** (`list`/`read`/`create`/`update`/`delete`)
and **custom actions** (`kind: 'action'`), both inside a resource
(`resources[name].capabilities`) and at the manifest top level (standalone
operation sections).

| Key | Type | Notes |
|---|---|---|
| `name` | `string` | Unique within scope. |
| `kind` | `'list'\|'read'\|'create'\|'update'\|'delete'\|'action'` | |
| `method` | `'GET'\|'POST'\|'PUT'\|'PATCH'\|'DELETE'` | |
| `path` | `string` | Endpoint binding; supports `:param` interpolation from the row. |
| `roles` | `string[]` | Declared authorization (runtime gating + BE enforcement). |
| `enabled` | `boolean` | |
| **action-only** | | |
| `label` | i18n key | Button label. |
| `icon` | `string` | Action icon (mapped set, see §8). |
| `target` | `('row'\|'bulk'\|'collection')[]` | Where the button surfaces (row = compact icon, the default; bulk = the bar over the selected rows, run once per row the action accepts, never for a `download`; collection = labeled header button). Also read on `delete`: `row` offers it per row and on the detail screen, `bulk` on the selection through `deleteMany`. An action whose path has a `:param` the record cannot fill is not offered. |
| `payload` | `Record<string, unknown>` | Static body merged into the request. |
| `confirm` / `confirmText` | `boolean` / i18n key | Confirm dialog before running. |
| `input` | `{ fields: ActionInputField[], submitLabel? }` | Prompt for fields in a dialog, send as body (e.g. set-password). A v5 backend emits it for its own actions, derived from the route's body schema plus the route's `config.manifest.input` hint (backend `docs/API_V5.md` §7.1). |
| `visibleWhen` | `Record<field, Record<op, value>>` | Row condition controlling visibility; every operator of every field must hold. `{ null: true }` means "is null", `{ null: false }` means "is not null". |
| `refresh` | `boolean` | After success, invalidate list/detail → refetch (no full reload). Default on. |
| `download` | `string` | MIME type when the action returns a file (triggers browser download; `csv` → CSV). |
| `component` | `string \| null` | Override registry id for a custom action button; null → generic handler. |

`ActionInputField`: `{ name, label?, type?, widget?, required?, placeholder? }`. The dialog draws
`widget: 'password'` as a password input, `type: 'date' | 'datetime'` and `type: 'boolean'` with
the forms' own date picker and switch, `widget: 'textarea'` or `type: 'text' | 'textarea'` as a
textarea, and anything else as a text input; the label defaults to `field.<name>`. The body
carries only the fields touched, a cleared date as `null` as the forms send it; with none touched
it is `{}`, still sent, as a route with a body schema refuses a request without one.

---

## 6. Filters, sort, search

- **Filters** (`field.filterable`) open a Dialog; all conditions are combined with
  **AND**. Operator UI by type: enum/relation → multi-select `IN`; boolean →
  Yes/No/All (`eq`); number/date → range min–max (`ge`/`le`). Restrict offered
  operators with `field.operators`.
- **Saved filters**: the dialog keeps the filters in force under a name, and each saved one is a
  chip beside the Filters button that applies with one click (a second click takes it off). They
  live on the device (`localStorage`, `volcanic.admin.list.<resource>.presets`, with the tenant
  appended where there is one); a filter on a field the manifest no longer has is dropped.
- **Sort**: `list.sort` drives a "sort by" select + a ↑/↓ direction icon button.
  Absent → the sortable fields (`field.sortable`).
- **Search**: `search.fields` enables a global OR search box.
- **Operators available** (`FilterOperator`): `eq`, `neq`, `contains`, `containsi`,
  `ncontains`, `ncontainsi`, `starts`, `startsi`, `ends`, `endsi`, `gt`, `ge`,
  `lt`, `le`, `between`, `in`, `nin`, `null`, `notNull`, and for array columns
  (`multiple`) `overlap` ("any of") and `arrayContains` ("all of"). (`raw` is never exposed.)

---

### 6.1 Dashboard

`overrides.dashboard` declares the landing page, with no component to write. It is mounted at
`/dashboard`, heads the sidebar and opens first after the login; a route of the project marked
`index` stays the home, and one at `/dashboard` replaces the page.

```ts
dashboard: {
  columns: 4,                                   // 1 to 4 on a wide screen (default 4)
  widgets: [
    { kind: 'stat', resource: 'vehicle' },
    { kind: 'stat', resource: 'vehicle', label: 'dash.hidden', filters: { visible: false } },
    { kind: 'chart', resource: 'vehicle', by: 'status' },
    { kind: 'chart', resource: 'newsletter', by: 'subscribedAt', months: 12, colSpan: 4 }
  ]
}
```

- `stat` shows how many records there are. `chart` shows how many for each value of the field in
  `by`: an enum with options, a boolean, or a date split by month (`months`, 1 to 24, default 6,
  the current one included, cut in the zone of the browser).
- `filters` takes what the Filters dialog would hold: `{ status: ['draft'] }` for an enum or a
  relation, `{ visible: false }` for a boolean, `{ price: { min: 10, max: 20 } }` for a number or a
  date.
- A number is the total the backend sends with a page of one record: one request per stat and per
  bar. It counts records; sums and averages need a route of the backend and a custom page.
- It opens the list on the records it counted when all the fields it filters by are `filterable`;
  otherwise it is plain text, since the list could not show the filter in force.
- A widget on a list the user may not read is not drawn. One whose resource or field does not
  exist is left out with a warning in the browser console.
- `label` (default the plural of the resource, with the field for a chart), `icon` and `label` of
  the page itself, and `colSpan` (default 1 for a stat, 2 for a chart) are optional.

## 7. Widgets

**Selection order** (`pickWidget` in `src/ui/widgets/inputs.tsx`):

1. Registry **override** matching the form entry's `widget` (from `overrides.widget`
   / a plugin).
2. A **built-in-by-name** widget matching `widget`.
3. The **type default**.

An unknown `widget` id silently falls back to the type default.

**Built-in widget ids** (selectable via a `form.groups[].fields[].widget`):

| id | Component | Source |
|---|---|---|
| `multiselect` | MultiSelectWidget | `inputs.tsx` (`BUILTIN_WIDGETS`) |
| `combobox` | ComboboxWidget (editable select + `suggestions`) | `inputs.tsx` |
| `tags` | TagsWidget — grouped two-level menu + "contains" typeahead + removable chips, for a multi-valued enum. See §7.1. | `widgets/tags` |
| `image-single` | ImageSingle (upload) | `widgets/upload` (`defaultWidgets`) |
| `gallery-reorder` | GalleryReorder (upload + DnD) | `widgets/upload` |
| `file-upload` | FileUpload, the default of `file`: see §4.2 | `widgets/upload` |
| `rich-text` | RichTextWidget (TipTap editor, HTML output, **lazy-loaded**) | `widgets/richtext` |

**Type → default widget** (when no `widget` id resolves):

| Field type | Widget |
|---|---|
| `relation` | ReferenceSelect (server-sorted by `titleField`) |
| `text`, `textarea` | Textarea (plain multi-line) |
| `richtext` | RichTextWidget (TipTap editor, HTML) — falls back to Textarea if unregistered |
| `integer`, `number` | Number (text input + numeric `inputMode`, **no spinner** — avoids accidental scroll/drag increments; decimals stay typable) |
| `boolean` | Switch |
| `enum` | Select |
| `date`, `datetime` | Date |
| `json` | JSON editor |
| `file` | FileUpload (upload, list with name, type and download) |
| `image` | Placeholder: name `image-single` or `gallery-reorder` in the form entry |
| everything else | Text input |

> Register your own widgets via `overrides.widget` or a plugin (CONSUMING.md §3.1),
> then reference them by id in a form entry's `widget`.

### 7.1 The `tags` widget

A tag picker for a **multi-valued enum** (`type: 'enum'` + `multiple: true`, backed by
an array column such as Postgres `text[]`). Three parts: a button opening a two-level
menu of the option set, an input that filters by "contains" and can also accept
hand-typed text, and the chosen values as removable chips.

The taxonomy comes from the field's own options — no separate structure to keep in
sync. `EnumOption.group` names the section an option belongs to, **and the value IS
the section's i18n key**, so there is no naming convention and no label map:

```ts
tags: {
  type: 'enum',
  multiple: true,
  default: [],                       // see the note below — this matters
  enum: [
    { value: 'long_rent', label: 'enum.blogTag.long_rent', group: 'enum.blogTagGroup.rental' },
    { value: 'mechanics', label: 'enum.blogTag.mechanics', group: 'enum.blogTagGroup.workshop' },
    { value: 'news',      label: 'enum.blogTag.news' }   // no group → top-level leaf
  ]
}
```

Grouping rules: an option **with** a group is nested under it; an option **without**
one is a selectable leaf at the top level, listed last. Sections are ordered by their
*translated* heading (accent-aware), while options keep their declaration order inside
a section — the author's ordering of a group is meaningful in a way alphabetical is not.

**Featuring a group from another field.** A sibling field's option can declare
`linkedGroup: '<group key>'`; point the widget at it with `featureFrom` and that group
leads the menu, starred and already expanded, while the rest stay collapsed submenus:

```ts
// form entry
{ field: 'topic', widget: 'select' },
{ field: 'tags', widget: 'tags', featureFrom: 'topic', colSpan: 2 }
```

Featuring **reorders and marks — it never filters.** No sibling declared, sibling
empty, sibling filled *after* the tags, a value outside its option set: all behave the
same, with nothing featured and the groups alphabetical. Changing the sibling only
re-renders the menu; the selected values are never touched.

**Free text.** With `freeText` at its default (`verbatim`), Enter (or a comma) commits
whatever was typed. Typing a label that exists in the taxonomy always stores that
option's **value**, never the text — otherwise one concept ends up with two stored
spellings. Duplicates are rejected case-insensitively, commas are stripped (a stored
comma would split in two on the XLSX export/import round-trip), and a value outside the
taxonomy renders as an `outline` chip so it is visible at a glance.

**Value contract.** Always a `string[]`, in selection order. Reading tolerates `''`,
`null`, a bare string and an array with empty entries (blank, `null` or `undefined`,
all dropped); writing always emits an array,
never `''` or `null`. Declare `default: []` on the field: without it the form seeds `''`,
and a server that coerces types can turn that into a phantom `['']` entry.

---

## 8. Icons

Two independent mapped sets (unknown names fall back gracefully; **not** arbitrary
lucide names).

- **Sidebar / resource / group icons** (`src/ui/layout/icons.tsx`):
  `car`, `layers`, `users`, `mail`, `cog`, `building`, `tag`, `boxes`, `file`,
  `newspaper`, `help-circle`, `inbox`, `image`, `cart`, `dashboard`, `history`. Unknown → first-letter badge / neutral dot.
- **Action icons** (`src/ui/actions/ActionButtons.tsx`):
  `check`, `archive`, `download`, `refresh`, `send`, `star`, `star-off`. Unknown →
  `Zap` fallback.

To add an icon name, extend the relevant map in code.

---

## 9. i18n

The manifest emits **keys only** (`res.*`, `field.*`, `enum.*`, `action.*`,
`group.*`, `meta.*`). The project supplies dictionaries (`dictionaries` prop /
plugin). A **missing key is humanized** (last segment title-cased; for
`res.<name>.singular|plural` the `<name>` segment) rather than shown raw.

**Labels of the backend's own resources** ship in `systemDictionaries` (en/it,
`src/engine/systemDictionaries.ts`), merged right after `defaultDictionaries`:
`res.*`, `field.<resource>.<field>`, `enum.*` and `action.*` for `user`, `token`,
`changeLog`, `governanceLog`, `accessLog`, `systemUser`, `systemToken`,
`systemAccessLog` and `tenant`. A project's `dictionaries` override any of them.

**Reserved default keys** shipped in `defaultDictionaries` (en/it), override as
needed. Every literal key the engine and the ui translate is among them, in both
locales: `test/engine/i18n.test.ts` reads the sources and fails on a missing one.

- `error.*`: `unique`, `reference`, `required`, `forbidden`, `notFound`,
  `conflict`, `unavailable`, `tooManyRequests`, `generic` (used by `classifyBackendError` to
  humanize BE errors). A project adds `error.<CODE>` for a code of its own backend: the text is
  shown wherever that refusal is, and the thrown error carries the code as `serverCode`.
- `meta.*`: `id`, `createdAt`, `updatedAt`.
- `action.*`: `copy`, `clone`, `remove` (plus view-level `new`, `search`, `back`,
  `edit`, `save`, `cancel`, `delete`, `delete.confirmTitle`, `delete.confirmText`,
  `confirm`; bulk `deleteMany.confirmTitle`, `bulk.done`, `bulk.failed`).
- `list.*` (`pageInfo`, `pageSize`, `prev`, `next`; selection `selected`, `selectAll`,
  `selectRow`, `clearSelection`), `state.*` (`loading`, `empty`), `form.saveError`,
  `validation.*` (`required`, `pattern`), `nav.account`.
- `badge.featured`, `upload.*`, `sort.*` (`by`, `asc`, `desc`, `clear`),
  `filter.*` (`title`, `clear`, `any`, `yes`, `no`, `min`, `max`, `presets`,
  `preset.name`, `preset.save`, `preset.remove`).

---

## 10. `<VolcanicAdmin>` props (config-relevant)

Full list in `src/VolcanicAdmin.tsx` (`VolcanicAdminProps`) and CONSUMING.md §4.
The ones that shape configuration:

| Prop | Type | Notes |
|---|---|---|
| `apiUrl` | `string` | BE base URL (manifest + CRUD). |
| `apiBasePath` | `string` | Prefix between `apiUrl` and every resource path. Default `''` (v5 mounts routes at the API root); only for an API published under a sub-path. |
| `authEndpoints` | `Partial<Record<string, string>>` | Auth routes that win over `manifest.auth.endpoints`, key by key. |
| `plane` | `'tenant' \| 'control'` | Customer console (default) or platform console. See CONSUMING.md §4.2. |
| `tenant` / `tenantHeader` | `string` | Fixed tenant of a single-customer console; tenant header before the manifest names it (default `x-tenant-id`). |
| `authMode` | `'cookie' \| 'bearer'` | Defaults to `manifest.auth.mode`. |
| `basename` | `string` | Router basename when mounted under a sub-path. |
| `manifestOverrides` | `ManifestOverrides` | §2 — the main tuning surface. |
| `overrides` | `{ widget?, view?, action? }` | Component overrides keyed by manifest componentId. |
| `plugins` | `AdminPlugin[]` | Composable bundles (widgets/views/actions/routes/i18n/theme/branding). |
| `dictionaries` / `defaultLocale` / `locales` | i18n | |
| `theme` | `AdminTheme` | CSS-variable tokens (see §11). |
| `branding` | `AdminBranding` | Logo + app name (see §11). |
| `routes` | `AdminCustomRoute[]` | Extra pages/dashboards (+ optional sidebar entry). |
| `toastPosition` | `top/bottom × left/center/right` | Default `bottom-right` (keeps the top-right action area clear). |
| `dataProvider` / `authClient` / `loadManifest` / `manifest` / `fetchTenants` | overrides | For mocks / static manifest / custom loaders. |

### `AdminPlugin`

`{ name?, widgets?, views?, actions?, routes?, dictionaries?, theme?, branding? }` —
author with `defineAdminPlugin()`. See CONSUMING.md §3.5.

---

## 11. Branding & theme

**`AdminBranding`** (`src/ui/config.tsx`):

| Key | Type | Default | Notes |
|---|---|---|---|
| `appName` | `string` | `'Volcanic Admin'` | Sidebar header, login title, fallback badge: its initial, or the Volcanic Minds logo when no name is given. |
| `logo` | `string` | — | Expanded-sidebar + login logo (replaces badge + wordmark). |
| `logoDark` | `string` | — | Dark-theme variant of the expanded-sidebar logo (CSS-swapped by `.dark`). Also the default fallback for `loginLogoDark`. |
| `logoCollapsed` | `string` | — | Mark for the collapsed sidebar (falls back to the badge). |
| `logoCollapsedDark` | `string` | — | Dark-theme variant of the collapsed-sidebar mark (CSS-swapped by `.dark`). |
| `logoHeight` | `number` | `28` | Expanded logo height px. |
| `logoMaxWidth` | `number` | `170` | Expanded logo max width px. |
| `loginLogo` | `string` | `logo` | Login hero logo (usually bigger/richer than the sidebar mark). |
| `loginLogoDark` | `string` | — | Dark-theme variant of the login logo (CSS-swapped by `.dark`). Use when a light logo is unreadable on dark. |
| `loginLogoHeight` | `number` | `56` | Login logo height px. |
| `loginLogoMaxWidth` | `number` | `260` | Login logo max width px. |
| `poweredBy` | `boolean` | `true` | Show the theme-aware "powered by Volcanic Minds" signature on the login (bottom-right). Set `false` to hide (white-label). |

The login page is inside the `ThemeProvider` and uses theme tokens, so it renders
in **both light and dark** (follows the OS unless the user picks a mode). Every
light/dark logo pair (`logo`/`logoDark`, `logoCollapsed`/`logoCollapsedDark`,
`loginLogo`/`loginLogoDark`) and the VM signature swap variants via the `.dark`
class (CSS-only, no JS). Set only the light variant and it is used in both themes.

**`AdminTheme`** — CSS-variable tokens injected at the root (no Tailwind config
needed). Colors are **HSL channels** (e.g. `"221 83% 53%"`). Tokens: `background`,
`foreground`, `card(+Foreground)`, `popover(+Foreground)`, `primary(+Foreground)`,
`secondary(+Foreground)`, `muted(+Foreground)`, `accent(+Foreground)`,
`destructive(+Foreground)`, `border`, `input`, `ring`, `radius` (any CSS length).
A nested `dark` object overrides tokens under the `.dark` class.

---

## 12. Typed field names — `ManifestOverrides<GeneratedFieldMap>`

`volcanic-admin-pull` emits, alongside the generated manifest, a **field map** type:

```ts
// manifest.generated.ts (AUTO-GENERATED)
export type GeneratedFieldMap = {
  vehicle: 'id' | 'status' | 'name' | 'brand' | 'monthlyVatExcl' | …
  brand: 'id' | 'name' | 'logoUrl' | …
  …
}
```

Type the overrides against it and **every field reference is checked at compile
time** — `field:` in columns/form entries, `card` slots (`image`/`title`/`badges`/…),
`sort`, `excludeFields`, and the `fields` keys — with "did you mean" suggestions:

```ts
import type { ManifestOverrides } from '@volcanicminds/admin'
import type { GeneratedFieldMap } from './manifest.generated'

export const overrides: ManifestOverrides<GeneratedFieldMap> = { … }
```

A mistyped field name is a compile error instead of silently vanishing from the
view (the allowlist would just skip it). The generic defaults to `string`, so
untyped overrides keep working, and the runtime merge is unaffected (generics are
erased at the `mergeManifest`/`<VolcanicAdmin>` boundary). Regenerate after any BE
schema change to keep the map current. (Field-**name** typos are caught; typos in
the top-level *resource* keys of `resources` are not strictly rejected.)

---

## 13. Known drift / gotchas

- **Rich text** (`type: 'richtext'`) renders the built-in TipTap editor and stores
  **HTML**. The read-only view renders that HTML inside `.prose` (Tailwind
  Typography, shipped in the engine's `style.css` via the preset). The editor
  chunk is **lazy-loaded** — ProseMirror only ships to apps that use it. Content is
  produced from a constrained schema (no `<script>`); if you point the admin at an
  untrusted backend, still sanitize server-side (or wrap the display in DOMPurify).
- `mutationMode` is globally `optimistic` (Refine); capability actions
  invalidate → refetch. Do **not** use `useQueryClient` from `@tanstack` inside the
  engine (dual-instance with Refine v4 → "No QueryClient set").
- Relative storage URLs (`/media/...`) are resolved against the API origin via
  `absoluteUrl(apiUrl, url)`.
- After editing the engine and rebuilding its `dist`, a consuming app's Vite cache
  must be cleared to pick it up: `rm -rf node_modules/.vite && npm run dev`.

---

## Keeping this in sync

This document is a **maintained mirror** of the config surface. When you change any
of these, update the matching section here in the **same PR**:

| Area | Source of truth |
|---|---|
| Manifest types (Resource/Field/Capability/Enum/Image + view blocks) | `src/engine/types/manifest.ts` |
| Override surface + merge semantics + `FieldMap` generic | `src/engine/merge.ts` |
| Interpreted model (columns/card/form projection, allowlist/derive) | `src/engine/interpreter.ts` + `src/engine/types/model.ts` |
| `GeneratedFieldMap` codegen + overrides scaffold | `scripts/pull-manifest.mjs` |
| `<VolcanicAdmin>` props, plugins, theme tokens | `src/VolcanicAdmin.tsx` |
| Branding & nav item | `src/ui/config.tsx` |
| Widget selection + built-in-by-name ids | `src/ui/widgets/inputs.tsx` |
| Built-in widget registry (merged) | `src/ui/widgets/defaults.ts` |
| Upload widgets | `src/ui/widgets/upload/index.ts` |
| Rich-text editor (TipTap, lazy) | `src/ui/widgets/richtext/*` + `tailwind-preset.js` (typography) |
| Enum color palette | `src/ui/widgets/display.tsx` |
| Sidebar/resource icons | `src/ui/layout/icons.tsx` |
| Action icons | `src/ui/actions/ActionButtons.tsx` |
| Default i18n keys | `src/engine/i18n.tsx` |
| Table columns / card slots / form sections rendering | `src/ui/generators/{ListTable,ListCards,AutoForm,ShowView,layout}.tsx` |
| Filters / sort / search behavior | `src/ui/generators/{FilterBar,ListView}.tsx` |

See also: [`CONSUMING.md`](./CONSUMING.md) (setup, plugins, dev workflow),
[`ARCHITECTURE.md`](./ARCHITECTURE.md) (manifest v2 contract + engine design).
