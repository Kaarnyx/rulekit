# Market research

Verified 2026-11-28 against project and vendor documentation.

| Project | Installation and scope | Existing files and updates | Contribution and maintenance |
| --- | --- | --- | --- |
| Rulesync | npm CLI with initialization and generation from unified rules across many tools, including Claude Code, Cursor, Codex, and Windsurf. | Documents imports from agent files and generated outputs. Regeneration and importing are part of the workflow. | Broad target and feature support, with CLI, API, and an MCP server. Project-specific source rules drive output. [Rulesync repository](https://github.com/dyoshikawa/rulesync) |
| Ruler | npm CLI with a Markdown source directory and an apply command for multiple assistants. | Documents backups, revert, nested configuration, and optional gitignore and MCP configuration. | Teams edit central Markdown, and target support includes agent-specific configuration work. [Ruler repository](https://github.com/intellectronica/ruler) |
| RuleKit | Install selected technologies directly from the bundled catalog, or preview candidates detected from repository files. | Managed sections and dedicated file hashes protect local edits. Update uses the installed package, with no remote rule download. | Markdown and JSON are enough to contribute a template. This initial release focuses on four adapters and does not require runtime dependencies. |

The distinction is a curated, versioned starting library plus local lifecycle management. The templates link to official docs and favor instructions tied to specific implementation decisions. No independent quality ranking or adoption comparison was performed.

## Naming

The project brand is **RuleKit**, the npm package is `rulekit-cli`, and the executable is `rulekit`. The project owner reported that the original unscoped name `rulekit` is registered and that a manual lookup of `rulekit-cli` returned E404. Recheck the public registry immediately before publication. Nearby names include the separate game-rule assistant [@rulekitai/rulekit](https://www.npmjs.com/package/@rulekitai/rulekit), which documents the same executable name, and the unrelated rule-learning [RuleKit](https://github.com/adaa-polsl/RuleKit). No trademark clearance was performed.

## Implementation references

- [Node.js argument parsing](https://nodejs.org/api/util.html#utilparseargsconfig)
- [Node.js filesystem API](https://nodejs.org/api/fs.html)
- [Node.js release schedule](https://nodejs.org/en/about/previous-releases)
- [npm public package publishing](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/)
- [Verified agent documentation](agent-compatibility.md)
