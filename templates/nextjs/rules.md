# Next.js rules

## Rendering and routing

- Identify which router serves the changed route. Preserve existing Pages Router conventions such as getServerSideProps and API routes. Keep App Router layouts and pages as Server Components by default. Place `"use client"` at a narrow entry point for state, events, effects, or browser APIs. Pass serializable values across that boundary and keep server-only imports in server modules.
- Fetch data directly from its service or repository in server code. Avoid an internal HTTP round trip to your own Route Handler during server rendering. Start independent requests together, paginate collections, and stream slow UI with appropriate Suspense or loading boundaries. Preserve ordering where one query depends on another.
- Check the installed version and configuration before using caching defaults, tags, route segment settings, or revalidation APIs. Keep user- and tenant-specific results private. Establish who can see a cache entry and how a successful mutation invalidates it. Test refresh, navigation, and cross-user isolation.

## Request boundaries and failures

- Validate bodies, search parameters, route params, and forms at the server boundary. Treat Route Handlers and Server Actions as reachable endpoints. Verify authentication, resource ownership, and tenant permissions on every protected operation. A hidden button or guarded layout leaves other entry points reachable.
- Keep credentials in server-only modules. NEXT_PUBLIC_ variables can be embedded in browser bundles. Return explicit HTTP status codes in handlers and typed results for expected action failures. Log actionable context without raw tokens or sensitive user fields.
- Use error boundaries for recoverable UI errors and not-found behavior for absent resources. Plan retry and duplicate submission behavior. Keep initial rendering deterministic across server and browser. Read browser-only values after mounting or use an intentional client-only boundary.

## Delivery checks

- Set route-appropriate titles, descriptions, and canonical metadata. Provide meaningful image alt text and dimensions or constrained fill layouts. Use existing image and font optimization where deployment supports it. Verify remote image allowlists and ensure responsive sizes match the layout.
- Use semantic controls, accessible names, clear focus, and keyboard-operable forms. Measure client bundle changes when introducing a dependency and consider a server boundary or deferred import when it reduces shipped JavaScript.
- Run linting, type checks, and the production build. Exercise sign-in, protected navigation, invalid input, and mutations. Verify loading, error, empty states, and post-mutation revalidation with realistic data and permissions.
