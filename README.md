# butterflight

Human-first writing software designed to recognize and empower the next generation of creatives, so they can spend more time creating and less time dreaming.

# Repo structure

* `desktop`: Tauri v2 desktop app; React frontend; Rust host
    * `src`: React desktop frontend
    * `src-tauri`: Tauri v2 config, Rust host
* `web`: Next.js website
    `app`: Next.js routes and layouts

## Prerequisites

- Node.js supported by the installed Next.js version.
- npm.
- Rust and the platform-specific prerequisites required by Tauri v2. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Develop, build, and check

```sh
npm run dev               # Run both apps together
npm run dev:desktop
npm run dev:web

npm run build             # Build each workspace frontend
npm run build:desktop
npm run build:web

npm run lint              # Run lint scripts
npm run typecheck         # Run TypeScript checks
```
