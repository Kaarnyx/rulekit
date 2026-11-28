# Tailwind CSS rules

## Styling architecture

- Read the design tokens and existing utility conventions. Start with the mobile layout and add breakpoint changes as the content requires them. Use shared spacing, color, and typography tokens before introducing arbitrary values. Keep justified one-off values local.
- Extract semantic components or explicit variant maps when several callers share behavior. Keep classes near the markup they describe. Reserve custom CSS for cases where utilities make the intent harder to understand, and continue using any shared CSS primitives maintained by the project.
- Use complete literal class names for variants. Map controlled states to those literals. Avoid building partial class strings or accepting arbitrary external class names as styling instructions. Confirm that the production build scans the sources containing every variant, including shared packages where relevant.

## Version behavior and layout

- Check the installed major. Tailwind v3 commonly uses a JavaScript configuration, content globs, and Tailwind directives. Tailwind v4 commonly uses CSS imports, CSS-first theme definitions, and automatic source detection with explicit extensions when needed. Verify the project’s Vite or PostCSS integration and review the upgrade guide before migrating.
- Keep the project’s dark-mode strategy and test both themes. Use semantic tokens where colors must keep coordinated contrast in both themes. Respect system preferences and app overrides. Review the first paint when a preference is stored before mounting.
- Build layouts that can grow with translated text, dynamic data, and browser zoom. Test wrapping, narrow viewports, and wide screens before adding fixed heights or truncation. Make overflow deliberate and keep actions accessible when content changes.

## Accessibility, errors, and verification

- Preserve visible keyboard focus, semantic controls, and accessible names. Check contrast in default, hover, focus, disabled, and error states. Pair status colors with text or another meaningful cue. Keep labels and error messages readable if decorative icons fail.
- Respect reduced motion with appropriate motion variants. Keep layout transitions small and measure the cost of animations in larger regions. Prefer focus styles scoped to component behavior and avoid broad overrides that affect controls outside the task.
- Run the production CSS build. Check that all relevant states render when the compiler scans actual production sources. Exercise long text, keyboard input, zoom, responsive layouts, dark mode, reduced motion, and error states. Use visual regression tooling if available. Review CSS output size after adding new scanned packages and confirm the expected token values apply consistently.
