set shell := ["sh", "-cu"]

dev:
    ./node_modules/.bin/concurrently --kill-others --names DESKTOP,WEBSITE "just dev-desktop" "just dev-web"

dev-desktop:
    npm run tauri --workspace=@butterflight/desktop dev

dev-web:
    npm run dev --workspace=@butterflight/web

build:
    npm run build --workspaces --if-present

build-desktop:
    npm run tauri --workspace=@butterflight/desktop build
    mkdir -p dist/bundles/desktop
    cp -R desktop/src-tauri/target/release/bundle/. dist/bundles/desktop/

build-web:
    npm run build --workspace=@butterflight/web

lint:
    npm run lint --workspaces --if-present

typecheck:
    npm run typecheck --workspaces --if-present

check: lint typecheck

install:
    npm install

test:
    node --test

clean: clean-desktop clean-web
    rm -rf dist/

clean-desktop:
    rm -rf desktop/src-tauri/target/

clean-web:
    rm -rf web/.next/
