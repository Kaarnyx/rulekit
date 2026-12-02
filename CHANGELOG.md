# Changelog

## 0.1.2

- Add opt-in `conflicts --strict` for CI, with structured incomplete-analysis diagnostics and advisory defaults.
- Escape untrusted terminal controls and enforce bounded rule and backup discovery.
- Require exact on-disk capitalization for managed paths and report distinct or duplicate rule sources accurately.
- Reject malformed manifest and backup records, and strengthen file snapshot and lock checks.
- Keep malformed embedded backup manifest excerpts out of diagnostics.
- Treat invalid managed markers as incomplete analysis and validate backup size and directory capacity before writing.
- Preserve backup manifest transitions for managed paths whose bytes did not change.

## [0.1.1] — Conflict and safety update

- Added agent-specific conflict auditing and source-aware previews with line diffs, planned backups, absolute paths and JSON output.
- Added checksum-validated backup listing and confirmed transactional restore with a recovery backup.
- Retained v0.1.0 backup compatibility for currently owned files.
- Thanks to anonymous community feedback for suggesting contradictory-rule fixtures and a forced-update restore test.

## [0.1.0] — Initial release candidate

- Configured the npm package as `rulekit-cli`, with `rulekit` as its installed command.

- Bundled ten versioned technology templates and a shared coding workflow.
- Added Claude Code, Cursor, Codex, and Windsurf adapters.
- Added evidence-based stack detection and a local install, status, update, and removal workflow.
- Added dry runs, manifest validation, drift detection, backups for forced edits, and transaction rollback.
- Added cross-platform CI configuration and offline tarball verification.
