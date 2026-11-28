# Template authoring

A template is a pair of UTF-8 files. No JavaScript is needed to add a searchable, installable template. Automatic detection is a separate change that should include narrow evidence and fixtures.

For example, add `templates/sqlite/template.json` with:

```json
{
  "id": "sqlite",
  "name": "SQLite",
  "description": "SQLite schema changes, transactions, and lock handling.",
  "version": "1.0.0",
  "tags": ["database", "sql"],
  "aliases": ["sqlite3"],
  "patterns": ["**/*.sql"],
  "compatibility": "SQLite 3 with the application's supported driver.",
  "references": ["https://www.sqlite.org/lang_transaction.html"]
}
```

Add `templates/sqlite/rules.md` with this working minimal example and expand it before proposing a template:

```md
# SQLite rules

- Enable foreign key enforcement on each relevant connection where required by the driver and verify it in integration tests.
- Keep write transactions short. Define lock contention behavior and exercise rollback when a multi-step write fails.
- Bind data as parameters and use a trusted allowlist where dynamic identifiers are required.
- Test schema upgrades against a copy of representative data. Verify the old database remains recoverable when an upgrade fails.
```

Run `npm run validate:templates`, `node bin/rulekit.js show sqlite --agent cursor`, and `npm test`. When a new template is approved, update the catalog expectations in tests and the README table. ID and aliases must be unique lowercase hyphenated identifiers. Patterns document relevant files. Cursor and Windsurf select technology rules by description.

Target approximately 400–900 words when the scope warrants it. Cover architecture, version differences, common failures, secure boundaries, performance, and tests. Keep universal workflow guidance in the shared core. Put official HTTPS references in metadata. Use clear imperatives with concrete conditions. Avoid reserved RuleKit markers and unfinished placeholders.

Bump the template version whenever installed guidance or its rendered metadata changes. Keep stable IDs across releases. Use a patch for a small correction, a minor for expanded compatible guidance, and a major for substantial behavioral changes. Preview the new output for all affected agents before submitting.
