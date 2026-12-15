# Issue tracking

Work for this repository is tracked in Plane. This file is the short convention
for agents; the rules in `../AGENTS.md` still apply.

## Labels

| Label | Use for |
| --- | --- |
| `AI` | every issue created by an agent |
| `janus` | anything inside this repository (launcher: Tauri + Solid) |
| `api`, `infra`, `config` | cross-repo work: backend, hosts, server configuration |
| `Bug`, `Feature`, `Improvement` | the kind of change |

## States and priority

Backlog -> Todo -> In Progress -> Done, or Cancelled. Severity maps to Plane
priority: `urgent`/`high` for anything that blocks play or a release, `medium`
for degraded UX, `low` for polish. `none` means "not triaged"; do not use it for
a real finding.

## Issue shape

Where (file and function), why (impact on players or the release flow), fix (a
concrete first step). Five to eight lines; long analysis belongs on a page
linked from the issue.

## Gotchas

- Descriptions are HTML, not markdown.
- Updating `labels` replaces the whole set; re-send `AI` with the change.
- The API allows 60 requests per minute; batch writes per call.
- The launcher and the API ship separately: say when an issue needs a new
  `/launcher/*` payload.
