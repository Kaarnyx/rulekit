# TypeScript rules

## Contracts and module boundaries

- Inspect the effective tsconfig, project references, target runtime, and resolver before changing module settings. Preserve ESM and CommonJS boundaries. Prefer strict checking on new packages. Evaluate options such as noUncheckedIndexedAccess incrementally in existing projects and plan around the errors they expose.
- Let inference carry local implementation types when clear. Give exported functions stable parameter and return contracts when consumers depend on them. Use generics where they preserve relationships between inputs and outputs. Avoid type parameters that cannot be inferred and constraints that expose incidental implementation details.
- Use unknown for decoded JSON, caught values, and external inputs. Narrow with discriminants or complete predicates, and validate lengths, enums, and authority at important input boundaries. Treat assertions and overloads as compile-time descriptions. Add actual runtime checks when callers can bypass the type checker.
- Model mutually exclusive outcomes with discriminated unions. Use never to make missing cases fail type checking where appropriate. Represent omitted fields, explicit null, and absent indexed values according to the domain. Preserve those distinctions in serialization.

## Reliability and maintainability

- Avoid broad any, unsafe double casts, and non-null assertions that hide a real edge case. Narrow as close to the proof as possible. A predicate should check every property it promises. Use satisfies when a value must meet a contract while preserving useful inferred literals.
- Use deliberate error contracts. Return typed outcomes for expected failures when callers need to handle them. Narrow unexpected caught values before inspecting fields. Preserve causes and useful context internally, then sanitize public error messages and avoid sending secrets or infrastructure details to a client.
- Keep public exports small and prefer type-only imports when supported by the module configuration. Inspect emitted output after moving module boundaries because runtime dependencies and side effects can differ from type imports. Keep server credentials and privileged modules out of client imports.
- Use the simplest type that represents valid states. Measure editor or checker overhead before introducing recursive conditionals, large unions, or project restructuring. Keep overly broad inference and unnecessary annotations from obscuring API intent.

## Definition of done

- Run the repository’s actual type check and production compilation or bundling. Exercise supported consumer configs if exported types change. Use existing type-test infrastructure to cover legal and illegal calls for changed compile-time contracts.
- Add runtime tests for malformed data, null, undefined, boundary values, and expected failures. A passing compile-time test cannot establish runtime behavior. Verify actionable error mapping at the caller boundary. Remove exploratory suppressions and record the reason for any narrowly scoped interop exception.
