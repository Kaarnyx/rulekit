# Rust rules

## Ownership and API design

- Preserve the crate edition, toolchain, and minimum supported Rust version. Organize modules around responsibilities and expose the smallest public surface. Keep visibility narrow until callers need it. Introduce traits where multiple implementations or a clear boundary justify them.
- Borrow data when a function needs temporary access and take ownership when responsibility transfers. Prefer slices and borrowed strings when allocation is unnecessary. Introduce lifetimes to express actual borrowing relationships. Before cloning to satisfy the compiler, identify who uses the value and for how long.
- Use Result for recoverable failures and Option for absence. Use the question-mark operator when propagation preserves useful context. Reserve panics for violated invariants and document them in public APIs. Avoid unwrap and expect on paths where user input or I/O can fail. Give callers stable ways to distinguish expected errors.
- Parse external data at its boundary, cap lengths before allocating, and avoid leaking secrets through derived debug output or panic reports. Keep protocol and domain validation separate enough that callers cannot accidentally construct invalid domain values.

## Resources and concurrency

- Use RAII to release resources after success, failure, and cancellation. Review temporary files, handles, transactions, and background tasks. Keep shared mutations within a clear owner or synchronization boundary.
- Match the project’s async runtime. Avoid blocking workers with synchronous I/O or CPU work. Use explicit timeouts and bounded queues. Define how dropping a future affects in-flight operations. Avoid holding mutex guards across await points unless the type and reviewed protocol require it.
- Prefer safe Rust. When unsafe code is necessary, contain it behind a small reviewed interface and document the invariants for each operation. Consider pointer validity, alignment, initialization, aliasing, and lifetimes as applicable. Exercise the safe wrapper and use project tools that can check its invariants.
- Measure allocations and copying using real inputs before optimizing. Review crate features and transitive dependencies, along with locked versions, advisory checks, and project policy.

## Definition of done

- Run cargo fmt --check, cargo clippy for relevant targets and features, and cargo test. Use unit tests for local decisions and integration tests for public contracts. Include error propagation, bounded resource use, and cancelled work around affected boundaries.
- Verify documented examples and platform-specific features when changing public APIs. Check the minimum toolchain when compatibility changes. Confirm cleanup and failure behavior under realistic conditions, and record platform or feature combinations the available environment could not exercise.
