# Signal2Ship Agent Guide

Signal2Ship is a one-night hackathon prototype that turns a customer complaint
into cited live-web evidence, a structured incident capsule, and an explicitly
approved GitHub handoff.

## Boundaries

- Keep Octen, OpenAI, and Composio credentials server-side.
- Never dispatch an external action without a visible approval step.
- The GitHub destination is fixed by server configuration, not user input.
- Label fixtures and cached outputs honestly; never present them as live calls.
- Optimize for one reliable 60-second demo, not platform breadth.

## Validation

Run `pnpm verify`. The pure transformation seam is tested with Vitest; the
production build validates the Next.js boundary.
