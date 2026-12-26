# Publishing Forma UI

One plain number for everything: the `formafui` package, the `fui` command and the docs. There are no previews and no GitHub releases. A new version is a bump, a commit and a publish.

| Step                   | When                          | Example        |
| ---------------------- | ----------------------------- | -------------- |
| `bun run bump patch`   | Something is fixed            | 0.1.0 to 0.1.1 |
| `bun run bump minor`   | Something is new or different | 0.1.1 to 0.2.0 |
| `bun run bump <x.y.z>` | Any other step                | 0.9.0 to 1.0.0 |

## 1. Bump the version

While you work, write what changed under `## Next` at the top of the [changelog](CHANGELOG.md). Say what to do when an attribute, event or variable has another name. The site shows the file at `/changelog/`. Then run the bump. It sets the number in both `package.json` files, the lock files and `cli/Cargo.toml`, and gives the `Next` part of the changelog its number and the day.

## 2. Check and pack

Use a clean checkout of `main` with Bun, Node.js 22.18 or newer, npm, stable Rust with Clippy and rustfmt, `tar`, `zip` and `unzip`.

```sh
bun install
bunx playwright install --with-deps chromium webkit
bun run check
```

This runs every check on this machine and leaves the files to publish in `dist/release/`, with their checksums in `SHA256SUMS`:

| File                                | What it is                                                        |
| ----------------------------------- | ----------------------------------------------------------------- |
| `formafui-<version>.tgz`            | The package: HTML, Tailwind, React and the ready-made files       |
| `formafui-<system>-<version>.tgz`   | The `fui` command for one system. An install brings the right one |
| `forma-ui-standalone-<version>.zip` | The ready-made files alone, for the docs site                     |
| `forma-ui-docs-<version>.zip`       | The offline reference, for the docs site                          |

`formafui` names only the systems whose file was there when it was packed. On the others, everything except the `fui` command works.

`fui` for the other systems comes from GitHub. The [native workflow](.github/workflows/native.yml) builds and tests it for Linux and Windows when something changes that ends up in it. Start it by hand for the commit you publish, so it also covers both kinds of Mac. Take the files of that run, and pack again:

```sh
gh run download <run> --dir cli/target/runs
cp cli/target/runs/*/formafui-*.tgz cli/target/artifacts/
bun run pack:release
```

Packing refuses a file made from other sources.

## 3. Commit and publish

Commit the bump on `main` and push it. Then publish from the npm account that owns the name, the systems first:

```sh
npm login
cd dist/release
for package in ./formafui-*-*-*.tgz; do npm publish "$package"; done
npm publish ./formafui-<version>.tgz
```

Check it in an empty folder with `bunx formafui@<version> init` and `bunx formafui@<version> install`.

A number can be used only once. If a version is broken, publish the fix as the next patch and mark the broken one with `npm deprecate formafui@<version> "Use <next>"`.
