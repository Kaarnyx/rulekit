# Release guide

## Before making the repository public

- Use your GitHub-provided noreply address for commits if you want to keep your personal email private. Review the staged files before committing.
- Follow the setup steps in [the security policy](../SECURITY.md) before announcing the release. The [code of conduct](../CODE_OF_CONDUCT.md) explains the reporting and appeals limits for this single-maintainer project.
- Recheck `rulekit-cli` on the public npm registry. The owner reported an E404 during pre-release preparation. See [market research](market-research.md).
- Review the planned public files for local paths and credentials. Keep the Windows owner's local guide outside the public commit, or replace the example directory there with a generic one before sharing it. Keep secrets, npm credentials, archives, and backups outside the commit.

## Install tools and test

Download and install [Node.js LTS](https://nodejs.org/en/download), [Git](https://git-scm.com/download/win), and optionally the [GitHub CLI](https://cli.github.com/). On Windows, close the installer, reopen PowerShell from the Start menu, and check:

```powershell
node --version
npm.cmd --version
git --version
gh --version
```

Open the checkout in PowerShell with `Set-Location 'PATH_TO_RULEKIT'`, substituting the actual local directory. Run the following commands in that folder:

```powershell
npm.cmd run check
node bin/rulekit.js list
```

The check runs syntax validation, validates the catalog, runs local tests, and builds and installs the npm tarball in a temporary project. To try files yourself:

```powershell
$sample = Join-Path ([IO.Path]::GetTempPath()) ('rulekit-demo-' + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $sample | Out-Null
node bin/rulekit.js add nextjs --agent claude --cwd $sample
Get-ChildItem -Force $sample
Get-Content (Join-Path $sample 'CLAUDE.md')
node bin/rulekit.js add react --agent cursor --cwd $sample
node bin/rulekit.js status --cwd $sample
node bin/rulekit.js remove nextjs --cwd $sample
```

An empty project shows `[OK] create CLAUDE.md` and `[OK] create .rulekit/manifest.json` for the first install. If the npm PowerShell shim is blocked, keep using `npm.cmd`. On macOS and Linux, use `npm` in your shell.

## Publish the GitHub repository

Create or log in to your GitHub account. In GitHub email settings, copy the noreply email if you want to keep your email private. From the project checkout, configure a repository-only identity, substituting your own values:

```powershell
git status
git config user.name "YOUR DISPLAY NAME"
git config user.email "YOUR GITHUB COMMIT EMAIL"
```

If `git status` reports that the folder is not a Git repository, run `git init -b main` first. If the current branch has a different name, use `git branch -m main`. Stage the intended new files only:

```powershell
git add .editorconfig .gitattributes .gitignore .github assets bin docs scripts src templates tests package.json README.md CONTRIBUTING.md CODE_OF_CONDUCT.md SECURITY.md CHANGELOG.md ROADMAP.md LICENSE
git diff --cached --stat
git diff --cached
git commit -m "Build RuleKit 0.1.0"
gh auth login
gh auth status
gh repo create Kaarnyx/rulekit --public --source=. --push
gh repo view Kaarnyx/rulekit --web
```

Run the repository creation command only after approval and after confirming the signed-in account can create `Kaarnyx/rulekit`. Choose GitHub.com and the browser authentication flow when prompted. If the intended repository already exists and is empty, use `git remote add origin https://github.com/Kaarnyx/rulekit.git` and `git push -u origin main` after approval. If origin already exists, inspect it with `git remote -v` before changing anything. [GitHub repository setup](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository) and [GitHub CLI repository creation](https://cli.github.com/manual/gh_repo_create).

In the repository's About settings, use the description and topics from [launch strategy](launch-strategy.md). Set the website field to a verified project destination, such as the npm page after publication. Enable Issues, optionally enable Discussions, and enable security alerts and [private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository). After the first successful Actions run, protect main with required pull requests and CI checks if your plan allows it. Once publishing succeeds, use **Releases → Draft a new release** to create tag `v0.1.0` from the tested commit and paste the corresponding changelog entry.

## Publish to npm

Create an npm account and verify its email address. Enable two-factor authentication and keep recovery codes private. Follow the browser login and MFA prompts. From the checkout in PowerShell:

```powershell
npm.cmd login
npm.cmd whoami
npm.cmd view rulekit-cli name version --registry=https://registry.npmjs.org
npm.cmd run check
npm.cmd pack --dry-run
```

If npm returns a package you do not control, stop. If it returns E404, confirm you reached the public registry and that your signed-in account can claim the name. A network error tells you nothing about availability. npm can enforce naming policies at publish time. If the name cannot be used, agree on a scoped or alternate package name before editing package metadata and examples. With a scoped package, `npm publish --access public` is necessary for public visibility and a package-qualified npx command may be required.

`package.json` already points to the intended `Kaarnyx/rulekit` repository. Verify the destination and check the package name and contents before approving publication:

```powershell
npm.cmd publish --access public
npm.cmd view rulekit-cli@0.1.0 name version
```

In a separate temporary folder, verify public retrieval and run `npx.cmd rulekit-cli --version` and `npx.cmd rulekit-cli add nextjs --agent claude --dry-run`. Keep publishing authorization separate from GitHub push. Consult [npm public publishing](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/) and [publishing account security](https://docs.npmjs.com/requiring-2fa-for-package-publishing-and-settings-modification/).

After the destinations resolve, add these Markdown badges to the README. The npm badges use the package name and the CI badge uses the GitHub repository name.

```md
[![CI](https://github.com/Kaarnyx/rulekit/actions/workflows/ci.yml/badge.svg)](https://github.com/Kaarnyx/rulekit/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/rulekit-cli)](https://www.npmjs.com/package/rulekit-cli)
[![npm monthly downloads](https://img.shields.io/npm/dm/rulekit-cli)](https://www.npmjs.com/package/rulekit-cli)
```

## Maintain later releases

Make a branch, update code and changelog, bump changed template versions, and run all checks. Update the package version with `npm version patch --no-git-tag-version` for a compatible fix, using minor or major where appropriate. Review GitHub pull requests and CI, merge, then publish from the exact reviewed commit and create the corresponding release and tag. Existing npm versions cannot be reused.

Triage issues with a minimal reproduction and keep security reports private. If repeated publishing warrants automation, configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) with an explicit release workflow, protected environment, and least-privilege OIDC. CI in this checkout runs verification only.

| Symptom | Recovery |
| --- | --- |
| Command is unrecognized | Reopen PowerShell after installing Node, Git, or GitHub CLI and check its version. |
| npm.ps1 cannot be loaded | Use `npm.cmd` or `npx.cmd` in PowerShell. |
| Git says Author identity unknown | Set both repository-local Git identity values. |
| GitHub authentication or network fails | Run `gh auth status` and verify GitHub access in a regular terminal. Reauthenticate in the browser if needed. |
| npm reports E403 or a version conflict | Verify package ownership, 2FA, registry, and whether the version is already published. |
| RuleKit reports a modified rule | Run `rulekit status` and move custom edits outside managed blocks before repairing. Preview any forced repair first. |
