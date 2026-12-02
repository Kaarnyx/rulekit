# Release guide

GitHub is RuleKit's primary distribution channel. npm registry publishing is postponed. Building and installing a local TGZ does not require an npm account.

The v0.1.0 tag and release already exist. For README and launch documentation updates, commit the changes on the default branch and review CI. Use the tagging and release steps below only when preparing a new version, with the version and asset names updated accordingly.

## Prepare the release commit

Use Node.js 22 or newer, Git, and the GitHub CLI. Open PowerShell in the RuleKit checkout. Use your GitHub-provided noreply address for commits if you want to keep your personal email private.

```powershell
git status --short --branch
git remote -v
gh auth status
npm.cmd run check
git add README.md docs/release-guide.md docs/release-v0.1.0.md docs/launch-strategy.md
git diff --cached --stat
git diff --cached --check
git diff --cached
git commit -m "Prepare GitHub-first RuleKit v0.1.0 release"
```

Review staged changes before committing. Keep local guides, generated test instructions, and release archives out of the commit.

## Push and tag after owner approval

Confirm `origin` points to `Kaarnyx/rulekit`. Review all nine [CI matrix jobs](https://github.com/Kaarnyx/rulekit/actions/workflows/ci.yml) for the exact release commit after pushing. If any job fails, resolve it before tagging. Confirm the tag is unused and stop if it already exists.

```powershell
git push origin main
git rev-parse HEAD
git ls-remote --tags origin refs/tags/v0.1.0
```

With the release commit checked out and its CI green:

```powershell
git tag -a v0.1.0 -m "RuleKit v0.1.0" HEAD
git push origin refs/tags/v0.1.0
npx.cmd --yes '--package=github:Kaarnyx/rulekit#v0.1.0' rulekit --version
```

Expect `0.1.0` from the last command.

## Build and publish release assets

Build the assets again from the clean checkout of the tagged commit. The TGZ contains the npm-installable payload. The ZIP preserves the tracked source snapshot with a top-level folder.

```powershell
git status --short
git rev-parse HEAD
git rev-parse 'v0.1.0^{}'
npm.cmd run check
npm.cmd pack --offline --ignore-scripts
git archive --format=zip --prefix=rulekit-v0.1.0/ --output=rulekit-v0.1.0.zip v0.1.0
tar -tf rulekit-cli-0.1.0.tgz
tar -tf rulekit-v0.1.0.zip
```

Confirm the two commit IDs match, review the archive listings, and enable **Private vulnerability reporting** under **Settings → Advanced Security**. See the [security policy](../SECURITY.md).

After owner approval to publish the GitHub Release:

```powershell
gh release create v0.1.0 rulekit-cli-0.1.0.tgz rulekit-v0.1.0.zip --repo Kaarnyx/rulekit --verify-tag --title "RuleKit v0.1.0" --notes-file docs/release-v0.1.0.md
gh release view v0.1.0 --repo Kaarnyx/rulekit --web
```

Open the release, confirm both named assets are downloadable, and rerun the pinned command in a clean project. [GitHub CLI release command reference](https://cli.github.com/manual/gh_release_create)

## Smoke test in a temporary project

```powershell
$sample = Join-Path ([IO.Path]::GetTempPath()) ('rulekit-demo-' + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $sample | Out-Null
npx.cmd --yes '--package=github:Kaarnyx/rulekit#v0.1.0' rulekit add nextjs --agent claude --cwd $sample
Get-Content (Join-Path $sample 'CLAUDE.md')
npx.cmd --yes '--package=github:Kaarnyx/rulekit#v0.1.0' rulekit remove nextjs --agent claude --cwd $sample
```

For future releases, update the version and changelog, run all checks, and build assets from the exact commit selected for the new tag. Use GitHub Issues for general bugs and the private advisory workflow for vulnerabilities.

## v0.1.2 release verification

Record the redacted security and secret-scan findings, regression results, offline package verification, and all nine Linux, Windows, and macOS matrix results for the candidate. Verify the local commit identity against the maintainer's GitHub noreply identity before creating the release commit. Keep addresses and local paths out of shared review logs.

Exercise `conflicts --agent all --strict --json` against isolated fixtures. Verify exit `0` for a complete scan with no unresolved supported conflicts, exit `1` for unresolved precedence or incomplete discovery, and exit `2` for invalid usage. Verify that the advisory invocation and dry runs still succeed on supported conflicts.

Record explicit maintainer approval of the exact reviewed commit and verified package before tagging or publishing.
