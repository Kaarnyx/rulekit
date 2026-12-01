# RuleKit v0.1.0

RuleKit installs and maintains project instructions for Claude Code, Cursor, OpenAI Codex, and Windsurf. This first release includes ten technology templates, stack detection, and a workflow that preserves existing project instructions.

## Install from GitHub

Use Node.js 22 or newer and Git. From the project where you want to install rules:

```sh
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit --version
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit add nextjs --agent claude --dry-run
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit add nextjs --agent claude
```

Use `npx.cmd` if Windows PowerShell blocks the script shim. GitHub is the distribution channel for this release. npm registry publishing is postponed.

## What's included

- Templates for Next.js, React, Python/FastAPI, TypeScript, Tailwind CSS, Node.js, Supabase, Rust, Go, and Docker.
- Automatic stack detection and previews that show affected files before writing.
- Managed rules you can inspect, update, or remove while preserving existing project instructions.
- Zero runtime dependencies. RuleKit runs offline after installation.

## Release assets

- `rulekit-cli-0.1.0.tgz` is an installable package archive. Download it and run `npm install --save-dev ./rulekit-cli-0.1.0.tgz` followed by `npm exec -- rulekit list`.
- `rulekit-v0.1.0.zip` is the source snapshot. Extract it and run `node bin/rulekit.js list` from the extracted directory.

For general bugs, use [GitHub Issues](https://github.com/Kaarnyx/rulekit/issues). For vulnerabilities, follow the [security policy](https://github.com/Kaarnyx/rulekit/blob/v0.1.0/SECURITY.md).
