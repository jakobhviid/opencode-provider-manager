# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.3.1] - 2026-12-22

### Fixed
- The model cache is rebuilt from its raw endpoint entries when the plugin loads, with the running version's rules and the current settings. It held the models as the version that wrote it enriched them, and a short-lived opencode (one another tool starts to list models) exits before its first fetch, so after an upgrade it kept showing the old names and capabilities.

## [3.3.0] - 2026-12-22

### Changed
- Models show the `name` their endpoint publishes by default, and the id when it publishes none. The previous default showed ids even when the endpoint named its models. "Exact model IDs" is a stored per-provider choice; a provider with no stored style takes the new default.

### Fixed
- llama-swap selectors take tools, vision and context from the entry they route to (`meta.llamaswap.targets`). They were listed with no tools, no vision and the 128k fallback context, so an agent on one could not call tools.

## [3.2.0] - 2026-10-14

### Added
- `onlyConfiguredProviders` in `settings.json` lists only providers declared in an opencode config file (global, plus project configs up to the git root), hiding opencode's hosted models and logged-in services. Each machine derives the set from its own config, so one fleet-wide setting needs no per-machine provider list.
- Changes to `settings.json` made outside the plugin (a fleet manager, a hand edit) apply live.

### Fixed
- Writing `settings.json` keeps top-level keys the plugin doesn't manage.

## [3.1.0] - 2026-10-14

### Added
- `/pm-add-provider` and `/pm-remove-provider` add and remove the provider in `enabled_providers` when the config has that allow-list, so a config that shows only your own providers stays that way without hand edits.

## [3.0.0] - 2026-10-14

### Changed
- Ported to the opencode 2 plugin API (`@opencode/plugin`); requires opencode 2. opencode 2 resolves a local plugin directory to `<dir>/server.js` and `<dir>/tui.js` and requires a default export of `{ id, setup }`, so the 2.x package was silently skipped and dynamic providers came up with no models.
- Discovery runs as a model transform and keeps running: models are re-fetched every 60 seconds and applied live, the last good list survives outages, and a disk cache makes them available at startup.
- Only chat models are listed; embedding, reranker, speech, transcription, and image models are skipped based on what the endpoint reports.
- Capabilities and context come from the endpoint first (`capabilities`, `supported_parameters`, `architecture`, `context_length`/`max_model_len`), then models.dev. Models on endpoints that report nothing default to tools on, matching opencode.
- All TUI commands are prefixed `pm-`: `/pm-providers`, `/pm-reload-models`, `/pm-add-provider`, `/pm-edit-provider`, `/pm-remove-provider`, `/pm-toggle-provider`, `/pm-set-model-filter`, `/pm-override-model`, `/pm-set-default-model`.
- The TUI half is UI only; discovery and config writes run in the server plugin and are reached over plugin RPC.
- `/pm-add-provider` and `/pm-remove-provider` handle both the legacy `provider` and native `providers` config sections; adding over an existing provider edits its address and key in place.
- The display style is a per-provider plugin setting (opencode strips unknown provider keys such as `displayStyle`).
- The runtime dependency closure is `jsonc-parser` alone (360 KB staged, from ~6 MB).

### Removed
- `/add-provider-auth` and `/remove-provider-auth` — opencode's `/connect` and `opencode auth logout` manage keys, and discovery reads keys stored that way.
- `/test-provider` — `/pm-providers` shows each provider's model count, last check, and last error.
- `/toggle-auto-reload` and the `SIGUSR2` reload — opencode watches its config and the plugin applies its own changes live.
- The `/refresh-models` alias, and the agent tools that duplicated the TUI commands.
- The `dynamic: true` provider flag, which opencode 2 strips from config. A provider is discovered when it declares no models.

## [2.7.1] - 2026-07-28

### Changed
- `--llm` and the command help now spell out an explicit automation/idempotency contract for declarative installers (temper, Ansible, cloud-init, LLM agents): prerequisites and ordering (opencode), the non-interactive / user-scope / idempotent guarantees, the exact files and paths touched, the `--json` schema and its "already applied" (`changed: false`) signal, a read-only drift check, reversal, and upgrade behavior. No behavior change — the tool already worked this way; this makes it usable without reading the source.

## [2.7.0] - 2026-07-28

### Added
- Homebrew distribution via the [`jakobhviid/homebrew-tap`](https://github.com/jakobhviid/homebrew-tap) tap: `brew install jakobhviid/tap/opencode-provider-manager` installs the plugin (and `opencode` itself, via a formula dependency, if it's missing), then `opencode-provider-manager setup` wires it into opencode. `brew upgrade` keeps it current (automatic on Bazzite; enable `brew autoupdate --upgrade` on macOS) — no re-`setup` needed, since the config points at Homebrew's stable path.
- `opencode-provider-manager` CLI (Rust): `setup` (alias `install`) and `uninstall` make a comment-preserving edit of the `plugin` array in `opencode.jsonc` and `tui.json` (backing up first, idempotent), resolving the brew-installed plugin path per machine. Also ships `completions`, `man`, and `--llm`.

## [2.6.1] - 2026-07-28

### Fixed
- `/edit-provider` no longer freezes the discovered models (and a stale `api` URL) into the config — it now edits only `options.baseURL` in place.
- `/reload-models` and the `refresh-models` tool now authenticate with a provider's key from the auth store, not just `options.apiKey`/env (fixes 401s for keys set via `/add-provider-auth`).
- The `override-model` agent tool no longer clobbers a previously-set field when given only one of context/output; omitting both clears the override.
- `/set-model-filter` and `/edit-provider` prefill the current value as editable text instead of ghost-text placeholder, so confirming without retyping no longer wipes it.
- `removeCredential` guards against a malformed (non-object) auth store instead of throwing.
- `/add-provider` overwrite preserves the existing provider's custom options (e.g. headers).
- Model reloads keep the models.dev disk cache as an offline fallback (it's no longer deleted before the re-fetch).

## [2.6.0] - 2026-07-28

### Added
- Auto-reload: after a change (add/remove/edit provider, API keys, filters, overrides, default model, reload-models), the plugin reloads opencode in place via its built-in `SIGUSR2` handler, so changes apply immediately — no restart. Guarded to only fire when a handler is registered (it can never terminate opencode); otherwise it falls back to "restart to apply".
- `/toggle-auto-reload` (TUI) to turn auto-reload off/on. Persisted in the settings file.

### Changed
- Command toasts now say whether a change was applied live or needs a restart.

## [2.5.0] - 2026-07-28

### Added
- Provider management commands (TUI + agent tools): `/providers` (`list-providers`), `/test-provider`, `/edit-provider`, and `/toggle-provider` (enable/disable discovery).
- `/set-default-model`: pick a provider + model and set opencode's default `model` field.
- Model control: `/set-model-filter` (include/exclude patterns) and `/override-model` (context-window / output overrides with best-effort auto-detect + presets). Per-provider settings are stored in `~/.config/opencode-provider-manager/settings.json`.
- Discovery now also authenticates with a provider's key from opencode's auth store, not just `options.apiKey` / env.

### Fixed
- `/reload-models` / `refresh-models` no longer write an unloaded `<cwd>/config.json`. They re-discover, clear the models.dev cache, and report; changes apply on restart.

## [2.4.0] - 2026-07-28

### Added
- `/add-provider-auth` TUI command and `add-provider-auth` agent tool: set (or replace) the API key for an existing provider, stored in opencode's auth store.
- `/remove-provider-auth` TUI command and `remove-provider-auth` agent tool: delete a provider's stored API key while keeping the provider.

### Changed
- Renamed `/delete-provider` to `/remove-provider` (and the `delete-provider` tool to `remove-provider`) so all commands use consistent `add` / `remove` verbs.

## [2.3.0] - 2026-07-28

### Fixed
- `/add-provider` and the `add-provider` agent tool now persist the new provider to opencode's **global config file** (the one opencode actually loads) instead of via `client.config.update`, which wrote an unloaded `<cwd>/config.json`. Providers added through the UI no longer disappear on restart.

### Added
- `/delete-provider` TUI slash command and `delete-provider` agent tool: remove a provider from the global config (comments preserved) and delete that provider's stored credential from the auth store.
- `src/opencode-config.ts`: comment-preserving global-config writer (via `jsonc-parser`) plus an auth-store editor for credential removal.

### Changed
- `/add-provider` now persists a minimal provider stub (no frozen `models` block), keeping the model list discovery-driven and the user's config clean.

## [2.2.0] - 2026-05-23

### Added
- `add-provider` server tool for web/desktop provider setup (no TUI required)
- `refresh-models` server tool now performs full live re-discovery and config update (previously only cleared cache)

### Changed
- Extracted shared command logic into `src/commands.ts` to deduplicate between TUI commands and server tools
- Refactored TUI `/add-provider` and `/reload-models` to use shared logic

## [2.0.0] - 2026-05-21

### Added
- Automatic model discovery from any provider with a `baseURL` at startup
- [models.dev](https://models.dev) metadata enrichment (context windows, costs, capabilities, modalities)
- `/add-provider` TUI slash command for interactive provider setup
- `/reload-models` TUI slash command for in-session model re-discovery
- `refresh-models` server tool to clear the models.dev metadata cache
- `displayStyle` option to control model display names (`slug` vs `name`)
- Security: URL validation, model ID sanitization, error message redaction
- Stale cache fallback when models.dev is unreachable
- Environment variable support for API keys (`OPENCODE_LOCAL_<ID>_API_KEY`)
