## Project workflow

- Inspect the existing architecture, conventions, and entry points before editing. Preserve working behavior and make the smallest coherent change that solves the task. Keep unrelated refactoring out of the change.
- Verify uncertain assumptions against installed versions, tests, or primary documentation. Use APIs, packages, and configuration options that the project actually supports.
- Validate untrusted inputs at the boundary, protect secrets, and keep permissions scoped to the task. Request approval before destructive operations.
- Add or update relevant tests. Run existing checks and report their observed results, including checks you could not run. Keep changes maintainable and reviewable, and explain meaningful architectural trade-offs.
