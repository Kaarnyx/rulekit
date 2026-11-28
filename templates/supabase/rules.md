# Supabase rules

## Schema and policies

- Define ownership, foreign keys, nullability, and uniqueness in the database. Preserve tenant relationships with constraints where applicable. Commit migrations and test both new databases and upgrades. Use transactions, RPCs, or constraints for operations whose partial completion would violate data integrity.
- Enable Row Level Security on client-exposed tables. Review the grants together with each policy for anonymous and authenticated roles. Use SELECT, INSERT, UPDATE, and DELETE policies where needed. Verify USING checks existing-row access and WITH CHECK validates new row values for writes.
- Base access on verified identity and authoritative membership. Treat caller-provided tenant IDs and user-editable metadata as untrusted. Prevent ownership changes from moving records between tenants. Review views, functions, and joins for permission differences. Use security-invoker functions when they meet the requirements.

## Auth and Storage

- Use publishable or documented legacy anon keys for client access, with grants and RLS. Keep privileged secret and legacy service-role credentials server side, outside bundles, public environment variables, logs, and committed files. These credentials may bypass RLS. Independently authorize privileged operations on behalf of a user.
- Follow the SDK’s trusted server-side auth flow. Verify identity before sensitive work and keep authorization close to the data operation. Exercise expired sessions and protected-cookie handling. Return safe errors that preserve enough information for clients to respond correctly.
- Use private buckets for private assets and object policies that enforce operation and tenant scope. Limit signed URL lifetimes, validate upload size and type, and verify ownership beyond an object-prefix convention. Treat public buckets as public distribution.
- Restrict execution grants for privileged RPCs. When SECURITY DEFINER is necessary, review ownership, use a controlled search path, qualify referenced objects, and enforce authorization inside the function.

## Performance and definition of done

- Inspect query plans using representative data. Index common joins, RLS predicates, and tenant filters. Select explicit columns and paginate with predictable order. Scope Realtime channels and subscriptions to the intended audience, handle reconnects, and unsubscribe on disposal.
- Exercise policies using actual anonymous and authenticated roles and identities from different tenants. Cover guessed resource IDs, ownership changes, direct RPC calls, unauthorized writes, invalid uploads, and admin-only flows. Assert allowed operations too, so policy regressions are visible in both directions.
- Run migrations and policy tests locally before release. Generate client types if used. Verify representative session, subscription, and transaction behavior. Record each new privileged access path and check that errors and logs expose neither credentials nor another tenant’s data.
