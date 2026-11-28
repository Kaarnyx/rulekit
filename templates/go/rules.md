# Go rules

## Packages and contracts

- Keep packages cohesive and name them for their purpose. Put interfaces near consumers where a small contract helps. Return concrete implementations where that keeps API options open. Prefer a simple real implementation for tests when an interface would exist solely to mock behavior.
- Accept context.Context as the first parameter for work that can block or outlive the caller. Pass it through to database and network operations. Set local deadlines where needed and call the cancellation function for derived contexts. Use context values only for appropriate request metadata.
- Return errors explicitly and wrap with the operation when callers should inspect the cause. Use errors.Is and errors.As for classification. Keep public error contracts deliberate and handle cleanup errors where flushing or closing operations can report meaningful failure.

## I/O, security, and concurrent work

- Validate request bounds and authorization at entry points. Limit request bodies and downstream reads, verify resource ownership server side, and keep secrets out of logs and errors. Map expected domain failures to stable HTTP responses and return safe client messages.
- Set HTTP server timeouts including header and idle timeouts where appropriate. Set client deadlines and close response bodies. Design streaming endpoints explicitly because they may need different deadlines. On shutdown, stop accepting work, wait for tracked tasks with a bounded context, and close dependencies.
- Start goroutines with a clear owner, lifetime, and exit condition. Propagate cancellation through blocking operations. Bound worker creation and queues. The sender or coordinating owner closes a channel when no sends remain. Document who owns cleanup and test early cancellation and abandoned consumers.
- Pick a mutex or channel according to the coordination needed. Protect shared map access and avoid holding locks across external I/O. Measure real bottlenecks before adding workers or pooling buffers. Review go.mod changes for support, security, and maintenance costs.

## Definition of done

- Run gofmt, go vet, and go test on the changed module. Use table-driven tests when several inputs share one behavior. Exercise HTTP behavior with httptest where appropriate and cover invalid inputs, wrapped errors, timeouts, and resource cleanup. Prefer deterministic synchronization over sleeps.
- Run the race detector on supported platforms when shared state changes. Exercise graceful shutdown and cancellation to check for goroutine and resource leaks. Verify real startup when modifying flags or configuration. Explain public interface, concurrency, or ownership trade-offs in the change summary, and report any affected target you could not verify.
