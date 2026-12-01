# Security policy

## Supported versions

The 0.1.x release line is supported once published.

## Report a vulnerability

Sign in to GitHub, open the repository's [Security advisories page](https://github.com/Kaarnyx/rulekit/security/advisories), and select **Report a vulnerability** when the button is available. GitHub opens a private report for maintainers to review.

Include the affected RuleKit and Node.js versions, operating system, a description of the impact, and minimal steps to reproduce the issue. Remove credentials, private project content, and personal data from any supporting material. Keep sensitive details out of public issues, discussions, and pull requests, including when the private form is unavailable.

Maintainers review reports and coordinate follow-up and disclosure through the private advisory.

Use [GitHub Issues](https://github.com/Kaarnyx/rulekit/issues) for general software bugs you can discuss publicly.

## Filesystem security

RuleKit reads project signals and writes fixed instruction locations under the selected root. It refuses symlinks, junctions, hard-linked files and mismatched metadata paths. It preserves text outside valid managed sections. A forced change to edited managed text creates a local backup. RuleKit performs no telemetry, remote template fetches, credential collection, or AI calls. npm may use the network to acquire the package.

The Node filesystem APIs used here resolve paths by name. Checks and writes are separate operations, so hostile processes that can swap project paths concurrently remain outside the supported trust model. Use RuleKit in directories you control. Directory writes are serialized among RuleKit processes, with best-effort rollback on ordinary I/O errors. Interruption, power loss, and filesystem or ACL behavior can affect recovery. See [architecture](docs/architecture.md).

## Repository setup

Before announcing the release, enable **Private vulnerability reporting** under **Settings → Advanced Security** and confirm the **Report a vulnerability** button is visible to signed-in users without repository write access. Subscribe to security notifications so maintainers receive new reports. [GitHub setup instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository)

## Discovery and restore

Discovery reads only supported personal rule paths and exposes matched allowlisted directives, source paths and metadata. Preview output can contain full existing text for an affected project rule and excerpts of proposed changes. Avoid uploading raw previews or backups with sensitive instructions.

Restore checks UUIDs, UTF-8, single-link files, adapter paths, ownership transitions and exact-byte payload checksums. Checksums detect corruption and do not authenticate the archive author. Legacy payloads have no checksum or historical manifest and require current manifest ownership. A restore can replace newer instructions in a shared managed file only after confirmation and a recovery backup. Backup files request mode 0600 on platforms that support POSIX permission bits. Windows permissions depend on the directory ACL.
