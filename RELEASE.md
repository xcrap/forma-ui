# Releasing Forma UI

Use `bun run pack:release` for the library and `bun run pack:cli` for the native executable. Packing a workspace directly from a fresh checkout can omit the generated stylesheets and React output.

## Prepare the version

1. Verify publishing rights for the `@forma-ui` scope and all three names on npm. A missing package in the registry does not establish ownership. Keep the root workspace private.
2. Set one unused version in the root, all three package manifests and `cli/Cargo.toml`. Update exact dependencies between Forma packages, the JavaScript lockfile, `cli/Cargo.lock`, examples and [release notes](CHANGELOG.md) together. Record migration steps for changed attributes, events and CSS variables.
3. Use a clean checkout of the intended commit on `main`. Run the following locally with Bun, Node.js 22.18 or newer, npm and the `zip` command. CI uses `npm ci` with the committed lockfile. The package checks exercise installed tarballs. Pack after the catalog checks because each build replaces `dist/`.

```sh
set -e
bun install
bunx playwright install --with-deps chromium webkit
for check in catalog playgrounds a11y behaviors control theme advanced-forms packages
do
  bun run "check:$check"
done
bun run pack:release
bun run check:release
cd dist/release
shasum -a 256 -c SHA256SUMS
unzip -t forma-ui-standalone-*.zip
unzip -t forma-ui-docs-*.zip
for package in ./*.tgz
do
  npm publish "$package" --dry-run --access public --tag next
done
```

Inspect the file lists, licenses, entry points and dependency versions. The ZIP extracts to `forma/` with its scripts, styles, assets and notices. Serve the extracted folder over HTTP and verify a dialog in a fresh page. Keep the Markdown, JSON and optional skill together in the separate docs ZIP. Compare the build ID in its `forma-ui-catalog.json` with `fui info --json` from the extracted binary. Save the five archives and `SHA256SUMS` together as CI artifacts.

## Verify the native CLI

The [native workflow](.github/workflows/native.yml) runs manually or on a `v<version>` tag that matches the workspace. A numbered preview such as `v0.1.0-preview.3` also works with workspace version `0.1.0`. Keep the same base version in the archive names and executable. Use a new preview number for each build and attach only the files from the tagged commit.

Each runner builds from the same commit, runs the Rust tests and checks the extracted executable on a sample dialog. Linux also runs Clippy and the browser integration suite. The workflow saves build artifacts for review and has no publishing step.

| Platform               | Archive                            |
| ---------------------- | ---------------------------------- |
| macOS on Apple silicon | `fui-<version>-macos-arm64.tar.gz` |
| macOS on Intel         | `fui-<version>-macos-x64.tar.gz`   |
| Linux x64 with glibc   | `fui-<version>-linux-x64.tar.gz`   |
| Windows x64            | `fui-<version>-windows-x64.zip`    |

For a local check, use a supported host with stable Rust, Clippy, Chromium for Playwright and `tar`. Build before testing so the binary contains the current styles, behavior modules and assets.

```sh
bun run build:cli
cargo test --locked --manifest-path cli/Cargo.toml
cargo clippy --locked --manifest-path cli/Cargo.toml --all-targets -- -D warnings
bun run check:cli
bun run pack:cli
cd cli/target/artifacts
shasum -a 256 -c *.sha256
```

Each archive contains `fui` or `fui.exe`, installation instructions, the MIT license and third party notices. Verify the matching `.sha256` file for each archive. Linux can use `sha256sum --check *.sha256`. On Windows, compare `Get-FileHash .\fui-*-windows-x64.zip -Algorithm SHA256` with `Get-Content .\*.sha256`. Preserve the original archives and their checksum files separately from `dist/release/`.

## Publish a candidate

1. For the first release, an authorized npm maintainer can [publish the reviewed tarballs](https://docs.npmjs.com/cli/v11/commands/npm-publish/) with two factor authentication. Use `--access public --tag next`. Publish core first, then Tailwind and React. The `next` tag is public.
2. Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for each package with the exact repository and release workflow filename. Use a GitHub hosted runner, npm 11.5.1 or newer, `contents: read` and `id-token: write` in the release job. Match the repository URLs in the manifests. npm adds provenance automatically for public packages built from a public repository. Private repositories do not qualify for that attestation.
3. Install all three packages with the candidate version in clean consumer projects. Check Tailwind compilation, standalone HTML, React rendering and the published package metadata. Confirm the three versions resolve together before promoting any of them to `latest`.
4. Tag the tested commit. After both workflows pass, attach the verified library archives, `SHA256SUMS`, all four native archives and their individual `.sha256` files to the release. Publish the matching catalog and release notes. Switch the install guide to registry commands only when those commands resolve.

If a release breaks an app, restore the previous working tags for all three packages, deprecate the affected versions with a migration note and issue a new patch. Published version numbers cannot be reused.
