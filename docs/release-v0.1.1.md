# RuleKit v0.1.1

RuleKit now reports common contradictions across local coding-agent instructions. Installation, update, removal and restoration previews show affected rules, ownership, numbered changes, backup paths and a summary in terminal or JSON output.

- Use `rulekit conflicts --agent claude` to see conflicting statements, file paths, scopes and line numbers. Claude Code has no documented winning statement for conflicting user and project memory. Codex documents that closer instructions override earlier guidance. See the [agent compatibility matrix](https://github.com/Kaarnyx/rulekit/blob/v0.1.1/docs/agent-compatibility.md).
- Use `rulekit backups` and `rulekit restore <backup-id> --dry-run` to inspect recovery options before confirming. A confirmed restore preserves the current affected files in a new recovery run.
- RuleKit keeps the four adapters, ten bundled technology templates and zero runtime dependencies. All checks and rules processing run locally after installation.

Thanks to anonymous community feedback for suggesting both a global-versus-repository conflict fixture and a forced-update restore test.

After this release is published, install from its GitHub tag or download the attached package.

```powershell
npx.cmd --yes '--package=github:Kaarnyx/rulekit#v0.1.1' rulekit --version
npx.cmd --yes '--package=github:Kaarnyx/rulekit#v0.1.1' rulekit conflicts --agent claude
npm.cmd install --save-dev ./rulekit-cli-0.1.1.tgz
```

See the [terminal transcript](https://github.com/Kaarnyx/rulekit/blob/v0.1.1/docs/demo-v0.1.1.md) for a local conflict and restore example. Live agent behavior was not tested for this release.
