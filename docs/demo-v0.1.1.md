# RuleKit v0.1.1 terminal demo

Captured on Windows with Node.js 26.13.1 in an isolated temporary project and configuration root. Long preview output is filtered with PowerShell for readability. The Windows user-profile prefix is redacted. Clock values and UUIDs come from this run.

```text
PS> node bin/rulekit.js --version
0.1.1
PS> node bin/rulekit.js --cwd $project add nodejs --agent claude --config-root $config --dry-run | Select-String "Would|Conflict|:1 \[|Precedence|Summary"
Would update CLAUDE.md (<TEMP>\rulekit-demo-88fde9a4\project\CLAUDE.md)
Would create .rulekit/manifest.json (<TEMP>\rulekit-demo-88fde9a4\project\.rulekit\manifest.json)
  Conflict [claude/package-manager]
    <TEMP>\rulekit-demo-88fde9a4\config\.claude\CLAUDE.md:1 [global] Use npm
    <TEMP>\rulekit-demo-88fde9a4\project\CLAUDE.md:1 [repository] Use pnpm
    Precedence: unknown. Model behavior is not guaranteed.
  Conflict [claude/package-manager]
    <TEMP>\rulekit-demo-88fde9a4\config\.claude\CLAUDE.md:1 [global] Use npm
    <TEMP>\rulekit-demo-88fde9a4\project\AGENTS.md:1 [repository] Use pnpm
    Precedence: context-dependent. Model behavior is not guaranteed.
  Conflict [claude/package-manager]
    <TEMP>\rulekit-demo-88fde9a4\config\.claude\CLAUDE.md:1 [global] Use npm
    <TEMP>\rulekit-demo-88fde9a4\project\CLAUDE.md:1 [repository] Use pnpm
    Precedence: unknown. Model behavior is not guaranteed.
  Conflict [claude/package-manager]
    <TEMP>\rulekit-demo-88fde9a4\config\.claude\CLAUDE.md:1 [global] Use npm
    <TEMP>\rulekit-demo-88fde9a4\project\AGENTS.md:1 [repository] Use pnpm
    Precedence: context-dependent. Model behavior is not guaranteed.
Summary: 1 create, 1 update, 0 remove, 0 backup
PS> node bin/rulekit.js --cwd $project conflicts --agent codex --config-root $config
  Source <TEMP>\rulekit-demo-88fde9a4\config\.codex\AGENTS.md [codex, global, ., applicable, unmanaged]
  Source <TEMP>\rulekit-demo-88fde9a4\project\AGENTS.md [codex, repository, ., applicable, unmanaged]
  Conflict [codex/package-manager]
    <TEMP>\rulekit-demo-88fde9a4\config\.codex\AGENTS.md:1 [global] Use npm
    <TEMP>\rulekit-demo-88fde9a4\project\AGENTS.md:1 [repository] Use pnpm
    Precedence: documented — Use pnpm (<TEMP>\rulekit-demo-88fde9a4\project\AGENTS.md:1). Model behavior is not guaranteed.
    Documentation: https://learn.chatgpt.com/docs/agent-configuration/agents-md
PS> node bin/rulekit.js --cwd $project add nodejs --agent claude
[OK] update CLAUDE.md
[OK] create .rulekit/manifest.json
PS> node bin/rulekit.js --cwd $project update --force  # after editing a managed heading
[OK] create .rulekit/backups/f38e24d6-25f3-41c8-8fb6-35cef4729116/CLAUDE.md.bak
[OK] create .rulekit/backups/f38e24d6-25f3-41c8-8fb6-35cef4729116/backup.json
[OK] update CLAUDE.md
PS> node bin/rulekit.js --cwd $project backups
f38e24d6-25f3-41c8-8fb6-35cef4729116  verified  2026-12-01T08:28:25.499Z  force  CLAUDE.md
PS> node bin/rulekit.js --cwd $project restore $id --config-root $config --dry-run | Select-String "Would|Summary"
Would create .rulekit/backups/f90eb664-560d-4522-846e-d6040742438c/CLAUDE.md.bak (<TEMP>\rulekit-demo-88fde9a4\project\.rulekit\backups\f90eb664-560d-4522-846e-d6040742438c\CLAUDE.md.bak) [backup]
Would create .rulekit/backups/f90eb664-560d-4522-846e-d6040742438c/backup.json (<TEMP>\rulekit-demo-88fde9a4\project\.rulekit\backups\f90eb664-560d-4522-846e-d6040742438c\backup.json) [backup]
Would update CLAUDE.md (<TEMP>\rulekit-demo-88fde9a4\project\CLAUDE.md)
Summary: 0 create, 1 update, 0 remove, 2 backup
PS> node bin/rulekit.js --cwd $project restore $id --yes
[OK] create .rulekit/backups/326e9e58-9943-46f9-9b4f-f0d5b2cbaac7/CLAUDE.md.bak
[OK] create .rulekit/backups/326e9e58-9943-46f9-9b4f-f0d5b2cbaac7/backup.json
[OK] update CLAUDE.md
PS> Select-String "## Edited project workflow" $file | ForEach-Object Line
## Edited project workflow
```
