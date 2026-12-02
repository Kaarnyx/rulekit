# RuleKit v0.1.2

[RuleKit v0.1.2](https://github.com/Kaarnyx/rulekit/releases/tag/v0.1.2) adds an opt-in strict conflict check and hardens local discovery, filesystem writes and backup recovery. It retains all four adapters, ten technology templates and zero runtime dependencies.

## Use strict mode

```sh
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit conflicts --agent all --strict --json
```

| Exit code | Result |
| --- | --- |
| `0` | The supported scan completed and every detected conflict has documented precedence. |
| `1` | At least one conflict has unknown or context-dependent precedence, or discovery was incomplete. |
| `2` | The invocation uses invalid CLI arguments. |

Conflict checks and dry runs remain advisory by default. Strict mode is read-only. JSON reports include an `incomplete` array for blockers such as invalid managed markers, unreadable sources, ambiguous paths or scan limits. Informational scope restrictions are reported in `notes`. The scan covers supported directives in selected local sources. Account and team rules, imported files and arbitrary prose are outside its scope. Documented precedence does not guarantee model behavior.

## Filesystem and backup changes

- Managed paths require exact on-disk capitalization. Discovery deduplicates canonical sources and reports ambiguous paths without choosing a winner.
- Terminal diagnostics escape control characters, and JSON consumers can still decode the original values. Malformed embedded backup manifests produce errors without parser excerpts.
- Backup generation checks the same archive boundaries used during reads. Metadata and each payload are capped at 2 MiB, an archive at 16 MiB, and a backup directory at 512 entries. Operations that need space for a backup stop before writing project files if the backup directory is full. Backup listing has a separate 64 MiB read budget.
- Backups record managed paths whose ownership changes even when their bytes stay the same or the files were already missing.

## Security limits and release checks

Use RuleKit only in project directories you control. Concurrent hostile filesystem changes can still exploit the time between checking and using a path. Backup hashes detect corruption, while archive authenticity depends on trusted provenance. Legacy backups have no checksums and require current manifest ownership. Keep backup payloads and raw preview or conflict output out of shared logs if they contain private instructions or paths. See the [security policy](../SECURITY.md).

The release validation recorded **65 passing tests** and **18 successful CI jobs**. The [pull request](https://github.com/Kaarnyx/rulekit/actions/runs/46835094711) and the `main` push each ran nine jobs across Linux, Windows and macOS on Node.js 22, 24 and 26. The CI check includes offline package content and installation verification.
