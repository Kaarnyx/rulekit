# RuleKit v0.1.0 launch posts

These are drafts for the maintainer. Share them only where the community allows project announcements.

## Reddit

**Title:** I maintain RuleKit, a CLI that installs project rules for Claude Code, Cursor, Codex, and Windsurf

I kept running into a small problem when trying different coding agents. The same repo needed similar guidance in several file formats, and I wanted to bring in stack-specific rules without overwriting what was already there.

RuleKit v0.1.0 ships ten templates, including Next.js, TypeScript, FastAPI, and Docker. It previews writes, records the sections and files it manages, and lets you remove those rules later. Here is a dry run you can try in a project with Node.js 22 or newer and Git:

```sh
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit add nextjs --agent claude --dry-run
```

I maintain the project and would value feedback on two questions. Which project conventions should the starter rules stay out of? If you try it with your agent, are the installation and activation steps easy to verify?

[Source and demo](https://github.com/Kaarnyx/rulekit) · [v0.1.0 release](https://github.com/Kaarnyx/rulekit/releases/tag/v0.1.0)

## Hacker News

**Title:** Show HN: RuleKit, a CLI for installing versioned AI coding rules

**Submission URL:** https://github.com/Kaarnyx/rulekit

**First comment:**

I maintain RuleKit. I wanted a starting point for versioned project instructions that I could install across several coding agents without replacing hand-written notes. The CLI ships ten technology templates and writes them through four adapters. A local manifest tracks the rules it owns so you can inspect or remove them. This release runs locally with zero runtime dependencies.

To try it with Node.js 22 or newer and Git, run `npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit list`. The README shows how to preview an install. I’d be interested in where this approach breaks down for teams that already maintain detailed agent instructions.

## DEV Community

**Title:** Using one rule catalog across Claude Code, Cursor, Codex, and Windsurf

When projects use more than one AI coding agent, the guidance often ends up spread across multiple file formats. I maintain RuleKit, a CLI that packages stack-specific starter rules and installs them in those formats.

Here is a small workflow to try with Node.js 22 or newer and Git. Start in a disposable project:

```sh
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit add nextjs --agent claude --dry-run
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit add nextjs --agent claude
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit status
```

The preview reports what would change. Installation writes the generated section and a manifest. Status tells you which rules are managed. Existing notes outside managed markers stay in place.

There are ten templates in v0.1.0. If you try one, I’d like to hear which guidance complements your project’s conventions and which parts deserve a narrower scope. [Repository and contribution guide](https://github.com/Kaarnyx/rulekit) · [Release assets](https://github.com/Kaarnyx/rulekit/releases/tag/v0.1.0)

## X

I maintain RuleKit, a CLI for installing project rules for Claude Code, Cursor, Codex, and Windsurf. v0.1.0 includes 10 templates and a dry run so you can preview file changes. Feedback on your agent setup is welcome. https://github.com/Kaarnyx/rulekit

## Discord

Hi! I maintain RuleKit, a CLI for installing and maintaining project rules across Claude Code, Cursor, Codex, and Windsurf. v0.1.0 includes ten templates and a preview before it writes any files. If anyone here maintains an existing agent setup, I’d appreciate feedback on how clearly the README explains what gets installed and how to verify that your agent loads it. The demo and pinned commands are here: https://github.com/Kaarnyx/rulekit
