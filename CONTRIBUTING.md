# Contributing

Documentation, template improvements, and focused bug fixes are welcome. For a larger adapter or workflow change, open a feature issue with your use case first.

1. On the GitHub project page, click **Fork**. In your fork, click **Code** and copy its HTTPS URL.
2. In a terminal, run `git clone URL_FROM_YOUR_FORK` (replace the example value), then `cd rulekit`.
3. Run `git switch -c docs/my-first-change` to make a branch. Use a name that describes your work.
4. Try `node bin/rulekit.js list`. Run `npm run check` from the checkout. Use `npm.cmd` in Windows PowerShell if its script policy blocks `npm`.
5. Commit the intended files, push to your fork, and open a pull request against the original project's main branch. Explain the behavior change and the checks you ran. Mention any compatibility and safety implications.

For a documentation change, test commands and relative links. For a technology contribution, use [the authoring example](docs/template-authoring.md). Improving an existing template usually involves the Markdown and a version bump in the same directory. Cite primary official documentation and distinguish version-specific advice.

For an adapter, add its identifier, aliases, evidence paths, renderer, ownership mode, and path function in `src/adapters/index.js`. Use fixed relative paths and match the vendor's official activation rules. Update CLI help, compatibility docs, README, and integration tests. Confirm that existing files and multi-agent transactions remain safe.

Run tests in isolated directories. Keep credentials, private instructions, and unrelated files out of commits. See the [code of conduct](CODE_OF_CONDUCT.md) and [security policy](SECURITY.md).
