# Varlock Schema Zed Extension

Zed port of the Varlock VS Code `@env-spec` extension for `.env.schema` files.

This is a personal fork of
[petercr/varlock-zed-extension](https://github.com/petercr/varlock-zed-extension).
It isn't in Zed's extension store, so it's installed as a Zed **dev extension**.
Compared with upstream it:

- fixes the language server crashing on startup (`connectionFactory is not a function`),
- aligns syntax highlighting with the official VS Code extension,
- parses unquoted decorator values like `@generateTypes(lang=ts, path=src/env.d.ts)`,
- ships the language server bundle in the repo, so no GitHub releases are needed.

## Features

- `.env.schema` language registration for Zed
- Tree-sitter highlighting via a Varlock-aware dotenv grammar
- `#` line comments, quote/brace auto-closing, and bracket pairs
- LSP-backed completions for decorators, `@type` values/options, resolver functions, `$KEY` references, and enum item values
- LSP-backed diagnostics for incompatible decorators, duplicate decorators, enum values, and static `@type` mismatches
- LSP-backed hover documentation for known `@decorators`

## Installation

Do this once on each device.

### 1. Install Rust with rustup

Zed compiles dev extensions locally, and it needs Rust installed through
**rustup** (other Rust installs don't work).

- Windows: download and run `rustup-init.exe` from <https://rustup.rs>.
  Accept the defaults; let it install the Visual Studio C++ Build Tools if it asks.
- macOS / Linux: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`

Then **fully quit and reopen Zed** so it picks up the new `PATH`.

### 2. Clone this repo

Pick a folder that will stay put. Zed loads the extension from it.

```sh
git clone https://github.com/JohannIsaac/varlock-zed-extension.git ~/zed-extensions/varlock-zed-extension
```

### 3. Install it in Zed

1. Open the command palette and run **`zed: install dev extension`**
   (or click **Install Dev Extension** on the Extensions page).
2. Select the cloned folder.
3. Wait for the build to finish. **Varlock Schema** then shows in the
   Extensions list with a dev badge.

### 4. Check it works

Open a `.env.schema` file. The language picker in the status bar should say
**Varlock Schema**. The first time, Zed downloads the language server from this
repo; after that, hovering a decorator such as `@optional` shows its docs.

If Zed opens `.env.schema` files as **Shell Script**, add this to your Zed
`settings.json`:

```json
{
  "file_types": {
    "Varlock Schema": [".env.schema", "*.env.schema"]
  }
}
```

## Updating

On each device:

```sh
git pull
```

Then click **Rebuild** on Varlock Schema in Zed's Extensions page.

## Troubleshooting

Run **`zed: open log`** to see build and language server errors.

- **`running rustc: program not found`**: Zed was started before Rust was
  installed, or from a shell with an old `PATH`. Fully quit Zed and reopen it.
  On Windows you can start it from PowerShell with a refreshed `PATH`:

  ```powershell
  $env:Path = [Environment]::GetEnvironmentVariable('Path','User') + ';' + [Environment]::GetEnvironmentVariable('Path','Machine'); & "C:\Program Files\Zed\Zed.exe"
  ```

- **`grammar directory ... already exists, but is not a git clone of ...`**:
  the grammar source in `extension.toml` changed. Delete the `grammars/` folder
  in the cloned repo (it's a gitignored cache) and rebuild.

- **Language server errors after an update**: delete
  `env-spec-language-server-*` in Zed's extension work folder
  (`%LOCALAPPDATA%\Zed\extensions\work\varlock-schema` on Windows,
  `~/Library/Application Support/Zed/extensions/work/varlock-schema` on macOS)
  and restart the language server.

## Making changes

### Structure

- `extension.toml` registers the Zed extension, language server, and dotenv grammar.
- `languages/env/` contains Zed language configuration and highlight queries.
- `tree-sitter-varlock-schema/` contains the grammar source used by Zed.
- `src/lib.rs` is the Zed extension bridge that downloads and launches the Node language server.
- `server/src/` contains the TypeScript language server source. Most core parsing/catalog behavior is copied from `dmno-dev/varlock/packages/vscode-plugin`.
- `server/dist/env-spec-language-server.js` is the built, committed language server bundle that Zed downloads.

### Highlighting

Edit `languages/env/highlights.scm`, then click **Rebuild** in Zed. Capture
names mirror the TextMate scopes in the VS Code extension
(`packages/vscode-plugin/syntaxes/env-spec.tmLanguage.json` in `dmno-dev/varlock`).

### Language server

Zed downloads `server/dist/env-spec-language-server.js` from the `main` branch
of this repo and caches it per extension version. After changing `server/src/`:

```sh
cd server
npm install
npm run typecheck
npm run dist
```

Then bump the version in `extension.toml`, `Cargo.toml` and `Cargo.lock`
(`varlock_env_spec_zed`) so existing installs download the new bundle. Commit
`server/dist/` with the change and push.

### Grammar

Zed fetches the grammar from the Git repository and commit in `extension.toml`,
not from your local folder. After changing `tree-sitter-varlock-schema/grammar.js`:

```sh
cd tree-sitter-varlock-schema
npx tree-sitter-cli@0.25.10 generate grammar.js
```

Commit the grammar and generated `src/` files, run `node scripts/pin-grammar.mjs`
to pin `extension.toml` to that commit, commit that, and push. Highlight queries
that use new node types only work once the matching grammar commit is pinned.

To try grammar changes before pushing, temporarily set the grammar
`repository` to your local clone (for example
`file:///C:/Users/<you>/zed-extensions/varlock-zed-extension`), pin it to a
local commit, delete `grammars/`, and rebuild. Switch it back before pushing.

`scripts/release.mjs` is from upstream's GitHub-release workflow and isn't used
by this fork.
