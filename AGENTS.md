<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Release versions

The Open Source link displays `version-<8-character Git commit>`, injected by `next.config.ts` at build time. The user requires a new version for every deployed application change. Commit release changes **before** the production build, then build and deploy that commit. Rebuild if any further application changes are committed after the build. Preserve unrelated working files and deferred feature notes unless they are part of the user's active request.
