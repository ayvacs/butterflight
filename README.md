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
- [Just](https://just.systems/).
- Rust and the platform-specific prerequisites required by Tauri v2. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Develop, build, and check

Run these commands from the repository root. Install JavaScript dependencies once with `just install`.

```sh
just dev                  # Run both apps together
just dev-desktop
just dev-web

just build                # Build each workspace frontend
just build-desktop        # Build desktop installers with Tauri
just build-web

just lint
just typecheck
just check                # Run lint and typecheck
```
