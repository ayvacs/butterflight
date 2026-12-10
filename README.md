<div align="center">
    <h1>Butterflight</h1>
    <p>
        Human-first writing software designed to recognize
        <br/>and empower the next generation of creatives,
        <br/>so they can spend more time creating and less time dreaming.</p>
    <img
        alt="Shield showing last commit date"
        src="https://img.shields.io/github/last-commit/ayvacs/butterflight">
    <img
        alt="Shield showing top language"
        src="https://img.shields.io/github/languages/top/ayvacs/butterflight">
    <img
        alt="Shield showing build status"
        src="https://img.shields.io/github/actions/workflow/status/ayvacs/butterflight/deploy.yml">
    <br>
    <img
        alt="Shield showing repository license"
        src="https://img.shields.io/github/license/ayvacs/butterflight">
    <a href="https://good-labs.github.io/greater-good-affirmation">
        <img
            alt="Greater good affirmation"
            src="https://good-labs.github.io/greater-good-affirmation/assets/images/badge.svg">
    </a>
</div>

## Structure

* `desktop/`: Tauri v2 desktop app; React frontend; Rust host
    * `src/`: React desktop frontend
    * `src-tauri/`: Tauri v2 config, Rust host
* `web/`: Next.js website
    * `app/`: Next.js routes and layouts
* `dist/`: Build output
    * `desktop/`: Compiled desktop frontend
    * `web/`: Compiled website
    * `bundles/desktop`: Compiled app binaries

## Local documents

The app reads its library from `~/.butterflight/`. Store each document as a text or Markdown file directly in `~/.butterflight/docs/` and list it in `~/.butterflight/manifest.json` like:

```json
{
    "documents": [
        {
            "id": "morning-pages",
            "title": "Morning pages",
            "file": "morning-pages.md",
            "updatedAt": "2026-12-10T16:00:00Z"
        }
    ]
}
```

## Prerequisites

* Node.js `26.15.0`
    * If you manage Node with `nvm`, run `nvm use` to switch to this version.
* [Just](https://just.systems/man/en/installation.html) (for automation purposes).
* Latest Rust stable
    * If you manage Rust with `rustup`, run `rustup install stable` to update it.
* All platform-specific [prerequisites](https://v2.tauri.app/start/prerequisites/) required by Tauri v2.

## Develop, build, check

Run all commands from the repository root:

```sh
just install              # Install JavaScript dependencies


# Develop

just dev                  # Run desktop app and website
                          # together in dev mode
just dev-desktop          # Run the Tauri desktop app in dev mode
just dev-web              # Run the Next.js website in dev mode


# Build

just build                # Build all workspace frontends
                          # (desktop and web)
just build-desktop        # Bundle the desktop app and installers
just build-web            # Build the Next.js website


# Check

just lint                 # Run linting across workspaces
just typecheck            # Run TypeScript type-checking
just check                # Run lint and typecheck
```
