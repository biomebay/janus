# Plane

Work for this repo is tracked in Plane: workspace **modkeep**, project
**Biomebay** (`BIOMEBAY`). This file is the label/priority convention and the
short recipe for agents. `AGENTS.md` links here.

## Where things live

| Entity | Value | ID |
|---|---|---|
| Workspace | modkeep | `cc826215-1001-4f5d-a33d-474ff272a14e` |
| Project | Biomebay (`BIOMEBAY`) | `a2c819ff-ba47-48eb-94b1-4d3156373eae` |
| Base API | `https://api.plane.so/api/v1/workspaces/modkeep` | `X-API-Key` header |

Agent identity is `opencode-agent`, project role **contributor**.

## Labels

Every issue created by an agent gets `AI`. Launcher work also gets `janus`, so a
filter on `janus` shows the whole launcher surface regardless of kind.

| Label | ID | Use for |
|---|---|---|
| `AI` | `9452e69a-6104-467e-8fcd-3999a08fb342` | every agent-created issue |
| `janus` | `595e8750-d55d-4d86-9375-0f1a55243235` | anything inside this repo (launcher: Tauri + Solid) |
| `api` | `763d194a-dfb0-4e60-929e-b69b4b673dd1` | public API: routes, auth, releases, downloads |
| `infra` | `f6b2c354-43c4-43bf-ab97-4ae5ad5f1cba` | hosts, docker, storage, deploy, CI |
| `config` | `c0bab626-ea99-4c78-ad93-7833587d4052` | plugin/server configuration |
| `bisquite` | `b89bcf98-ff44-419c-a502-e3d06ca21f27` | the Bisquite Minecraft server |
| `Bug` | `e37a0a58-bf55-48c1-9d4f-99c709599cdc` | broken behaviour |
| `Feature` | `7e88d224-74ce-495f-b739-3e94e87da585` | new capability |
| `Improvement` | `43262067-1396-4a84-b07f-bd34537d2815` | quality, UX, performance |

Launcher issues that need backend or infra changes get `janus` plus the extra
label (`api`, `infra`) and a note about the other repository in the description.
Labels are project-scoped; create or rename one with `label create` /
`label update`.

## States

| State | Group | ID |
|---|---|---|
| Backlog | backlog | `0d6744be-4eaf-4fd9-936d-f66a569bbbbf` |
| Todo | unstarted | `db598bd4-30bb-491b-a527-7b831e130225` |
| In Progress | started | `b4f86f9d-1371-4c5d-bc4f-88e7efe5afac` |
| Done | completed | `ddd89724-c17c-49b8-9f39-b318af84db7e` |
| Cancelled | cancelled | `36ecf1eb-2824-48e7-990c-7c57c871a54d` |

## Priority mapping

| Our severity | Plane `priority` |
|---|---|
| P0 | `urgent` |
| P1 (high) | `high` |
| P2 (mid) | `medium` |
| P3 (low) | `low` |

`none` means "not triaged", never use it for a real finding.

## Creating a batch

```js
const PID = 'a2c819ff-ba47-48eb-94b1-4d3156373eae';

await tools.plane.workitem({
  action: 'create',
  project_id: PID,
  name: 'Launcher: <short finding>',
  description_html: '<p>Where, why, fix.</p>',   // HTML, not markdown
  priority: 'high',
  state: '0d6744be-4eaf-4fd9-936d-f66a569bbbbf', // Backlog
  labels: ['9452e69a-6104-467e-8fcd-3999a08fb342', '595e8750-d55d-4d86-9375-0f1a55243235', 'e37a0a58-bf55-48c1-9d4f-99c709599cdc'],
  external_source: 'janus',
  external_id: 'janus-<slug>',
});
```

Check for duplicates first: `workitem list` with `project_id` and `per_page: 100`,
or a PQL filter such as `stateGroup = "backlog"`. Lists come back as
`{ result: { results: [...], next_page_results } }`; page with `cursor`. Verify a
batch by listing again.

## Issue shape

An audit finding is one issue and answers:

- **Where** - file and function, exact paths.
- **Why** - impact for players or the release flow, not restating the code.
- **Fix** - a concrete change someone can start from.

Keep the description short (5-8 lines). Routes, schemas and process details
belong in the description; long analysis goes to a linked Plane page.

## Gotchas

- Descriptions are HTML (`description_html`); markdown is not rendered.
- `labels` replaces the whole set on update and silently drops `AI`; re-send it
  when changing labels.
- The rate limit is 60 requests per minute per API key. Batch ~10-15 writes per
  `execute` call; the sandbox has no timers.
- Identifiers are `BIOMEBAY-<n>`; `a2c819ff-...` is the project, not an issue.
- Items imported from Linear keep the old key in `external_id` (`MN-<n>`); check
  it before creating, to avoid duplicates.
- Deleting a work item needs the Admin role; a contributor can create, update,
  comment and archive.
- Inside `execute`, backticks break the template literal - write HTML without
  inline code ticks or build it with single quotes.
- The launcher and the API ship separately: a launcher issue that needs a new
  `/launcher/*` payload must say so, otherwise it cannot be closed here.
