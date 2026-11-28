# Python and FastAPI rules

## API architecture

- Group routes with APIRouter and keep transport concerns at the edge. Use dependency injection for authentication, configuration, and request-scoped sessions. Put domain decisions in ordinary services that can be tested without HTTP. Follow PEP 8 and existing formatter and typing conventions.
- Define typed request and response models with deliberate optional fields, constraints, and enums. Use configuration and serialization APIs from the installed Pydantic major. Distinguish an omitted field from an explicit null in partial updates. Keep persistence and API models separate where exposed and accepted fields differ.
- Use response models or deliberate projections to exclude private fields. Treat headers, body, path values, uploads, and downstream data as untrusted. Limit expensive inputs and collections. Keep status codes and error shapes consistent across routers.

## I/O, authorization, and resources

- Use awaitable clients in async routes. Keep blocking database calls, file access, or synchronous HTTP clients off the event loop. Prefer sync handlers when using a blocking stack or offload bounded work. Move substantial CPU work or durable jobs to a suitable runner. Bound downstream calls with timeouts.
- Scope a database session to a request or unit of work. Make transactions explicit, roll back on failure, and close sessions in context managers or yielding dependencies. Avoid sharing mutable sessions across concurrent tasks. Initialize pools in application lifespan and close them on shutdown. Cover early disconnects in streaming cleanup.
- Authenticate through reusable dependencies and authorize each operation against the resource and caller. Validate token expiry, issuer, and audience where appropriate using audited verification facilities. Validate configuration at startup and load credentials from approved secret sources. Exclude credentials and raw request bodies from logs by default.
- Translate domain failures into documented HTTP responses. Distinguish validation, unauthenticated, forbidden, missing, and conflict cases. Log unexpected faults server side with correlation IDs and useful context, then return sanitized details.

## Definition of done

- Test with pytest and the repository’s TestClient or HTTPX transport. Drive lifespan explicitly for tests that rely on startup or shutdown. Scope dependency overrides and restore them on failure. Cover invalid input, authorization, rollback, timeouts, status codes, and response schemas.
- Run formatting, typing, and API checks. Compare OpenAPI changes when modifying public endpoints. Verify query counts and response sizes using realistic data, and exercise cleanup when introducing shared clients, streams, or background work.
