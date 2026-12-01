# Architecture

`bin/rulekit.js` dispatches to `src/cli.js`. The catalog validates bundled Markdown and metadata. Detection reads a bounded set of root-level paths. Adapters own naming, rendering, and ownership conventions. The planner computes snapshots and changes, then the filesystem layer serializes and applies the plan.

## Manifest and ownership

Schema 1 maps agent IDs to managed rule records. Each record contains a relative path derived from its adapter, a section ID or null, a three-part semantic version, and a SHA-256 hash. Shared files also track whether RuleKit created the original file. Hashing normalizes CRLF to LF for working copies on different operating systems.

Shared sections are delimited by standalone RuleKit comments with two preceding line breaks owned by the section. Only a tracked, well-formed section can be replaced or removed. Dedicated rules are owned only when their recorded path and hash match. New files are published exclusively with a same-directory hard link to a staged file. Existing files are replaced by rename. This requires a filesystem supporting these operations. Replacement preserves ordinary POSIX permission bits where supported. File ownership, ACLs, and extended attributes follow platform behavior.

## Planning and recovery

Preflight validates all affected files and checks writability. A project lock prevents overlapping RuleKit writes and snapshots are rechecked once the lock is held. Backups for forced edits are staged first, then rules, then the manifest. Ordinary errors trigger best-effort rollback. Each file publication is atomic where supported. The multi-file transaction has no durable journal. A process interruption can leave files ahead of the manifest.

If interrupted, check that the process has ended, inspect the affected files and backups, and restore a consistent manifest and matching rule files from version control. Remove a stale `.rulekit/lock` only once no RuleKit operation is running. Run `rulekit doctor` before retrying. Treat backups as local copies of private instructions. Exclude backups, locks, and temporary files from source control.

## Compatibility and limits

Unsupported schema versions stop writes. Future schema support should migrate a validated input through explicit steps and persist the migrated manifest as part of the same transaction, with reviewable fixtures for older schemas. A locally older package keeps installed rules from newer versions rather than downgrading them.

Use projects whose directory tree and local writers you trust. Path checks reduce link and traversal risk but cannot eliminate races with a hostile process able to rename directories in the same tree. See [security](../SECURITY.md).

## Rule discovery

The audit in `src/rules.js` reads supported agent paths from the selected root, its explicit context chain and known user configuration locations. It yields source metadata and bounded, allowlisted matches. The same audit accepts a virtual overlay of the planned changes so the preview can report current and proposed conflicts without materializing either rules or backup files. The preview builds line changes from snapshots with a bounded diff table and falls back to listing the changed span for large comparisons.

## Backup records

New runs retain the v0.1.0 flat payload filenames and include a `backup.json` record with the UUID, creation time, reason, manifest snapshots, file modes and SHA-256 digests of exact bytes. The normalized hashes in the live manifest continue to represent the installed template baseline. This lets restored customizations surface as modified in status. Restore checks that affected agent manifest configurations still match the expected post-operation state and keeps other agents' entries. A restore also stages a recovery run holding the bytes it replaces. A legacy payload can be restored if its destination is currently owned and its shared markers are valid. It retains current manifest state.
