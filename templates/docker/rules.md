# Docker rules

## Build layout and inputs

- Use a multi-stage build when compilation tools and test dependencies can stay out of the runtime image. Use a maintained base compatible with native packages and target platforms. Pin versions or digests according to policy, document how updates happen, and install locked dependencies reproducibly.
- Copy stable dependency manifests before frequently edited source when it improves caching. Use .dockerignore to exclude local output, editor files, credentials, and unrelated source. Review COPY paths against the actual build context. Use a BuildKit cache mount for substantial repeated downloads when supported.
- Supply build credentials through BuildKit secret or SSH mounts. Avoid tools that persist or echo credentials into logs, layers, or caches. Never bake secrets into images or pass them through ordinary build arguments. Inject runtime secrets through the deployment’s approved mechanism.

## Runtime configuration

- Run as a non-root user where supported. Grant write access only to required paths and volumes. Avoid privileged containers, host networking, unnecessary capabilities, and Docker socket mounts. Review the exposure before using any of these capabilities.
- Use an exec-form entry point so the main application handles signals and consider an init when child processes require reaping. Set resource limits and a bounded graceful shutdown based on realistic workloads. Persist application state in intended volumes or managed storage. Confirm ownership, backups, and restore behavior.
- Use a cheap, meaningful health check with appropriate startup period and timeouts. Keep readiness and liveness decisions aligned with the orchestrator. Avoid restarts merely because an optional service is unavailable. Keep log messages actionable and omit sensitive environment values.

## Compose and definition of done

- Use Compose service names for container-to-container traffic. Account for readiness separately from startup ordering. Publish only host ports needed for the workflow. Keep local bind mounts and development credentials separate from production settings.
- Build and run on relevant architectures when adding base images, downloads, or native modules. Verify platform-specific artifacts. Inspect the resulting image and available vulnerability reports, then plan an update path to patched digests.
- Run Compose configuration validation and build the image. Start representative services and exercise healthy and failed startup. Stop them to verify signal forwarding and bounded shutdown. Confirm persistence across recreation, intended runtime user, and realistic resource usage. Check what files and configuration ship before treating the image as ready for deployment.
