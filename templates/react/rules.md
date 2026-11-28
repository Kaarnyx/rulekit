# React rules

## Component and state design

- Build function components around coherent interactions or visual responsibilities. Compose children and small props before introducing broad context or generic frameworks. Keep business rules in testable domain functions. Use components for rendering, events, and connecting those functions to data.
- Put state at the closest common owner of the components that read and update it. Derive filtered lists and totals during render. Copy props into state only when intentionally snapshotting them. Use a reducer when complex transitions benefit from naming their legal states.
- Keep rendering pure and update objects and arrays immutably. Use functional updates when a new value depends on its previous value. Give list items stable identity keys and change a key deliberately to reset a subtree. Sorting should preserve focus and state on the right item.

## Hooks, forms, and failures

- Call Hooks at supported top-level positions. Use effects for synchronization with subscriptions, timers, widgets, or other external systems. Handle user-triggered work in event handlers. Specify actual dependencies and clean up resources. Prevent stale asynchronous results from overwriting newer data.
- Connect controlled inputs with stable values and synchronous change handlers. Preserve deliberate uncontrolled patterns such as file inputs. Link labels and descriptions to controls, expose field errors, and move focus deliberately after dialog or form transitions. Validate payloads server side.
- Render untrusted text as text. Sanitize user-provided rich HTML with a vetted project tool when HTML is required. Keep credentials out of browser state. Handle request failures in the data or event flow and isolate render failures with appropriate boundaries. React error boundaries have limited coverage of event handlers and async work.

## Performance and delivery

- Profile realistic interactions before introducing memoization. Address excessive state propagation, expensive computations, or large list rendering at their source. Memoize expensive work when measured and inputs remain stable. Check whether the project already uses compiler optimizations.
- Test behavior through accessible queries and the rendered DOM. Cover keyboard actions, form changes, stable item identity, and loading, empty, failure, and retry states. Mock at the network boundary when possible and assert observable behavior.
- Run project checks and exercise critical interactions with realistic volumes. Review cleanup under repeated mount and unmount, including Strict Mode where enabled. Verify accessible names, focus order, and meaningful feedback after updates.
