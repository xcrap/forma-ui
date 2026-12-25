# Releasing Forma UI

Only distribute the archives produced by `bun run pack:release`. Packing a workspace directly from a fresh checkout can omit the generated stylesheets and React output.

## Prepare the version

1. Verify publishing rights for the `@forma-ui` scope and all three names on npm. A missing package in the registry does not establish ownership. Keep the root workspace private.
2. Set one unused version in the root and all three package manifests. Update exact dependencies between Forma packages, the lockfile, examples and [release notes](CHANGELOG.md) together. Record migration steps for changed attributes, events and CSS variables.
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
for package in ./*.tgz
do
  npm publish "$package" --dry-run --access public --tag next
done
```

Inspect the file lists, licenses, entry points and dependency versions. The ZIP extracts to `forma/` with its scripts, styles, assets and notices. Serve the extracted folder over HTTP and verify a dialog in a fresh page. Save the four archives and `SHA256SUMS` together as CI artifacts.

## Publish a candidate

1. For the first release, an authorized npm maintainer can [publish the reviewed tarballs](https://docs.npmjs.com/cli/v11/commands/npm-publish/) with two factor authentication. Use `--access public --tag next`. Publish core first, then Tailwind and React. The `next` tag is public.
2. Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for each package with the exact repository and release workflow filename. Use a GitHub hosted runner, npm 11.5.1 or newer, `contents: read` and `id-token: write` in the release job. Match the repository URLs in the manifests. npm adds provenance automatically for public packages built from a public repository. Private repositories do not qualify for that attestation.
3. Install all three packages with the candidate version in clean consumer projects. Check Tailwind compilation, standalone HTML, React rendering and the published package metadata. Confirm the three versions resolve together before promoting any of them to `latest`.
4. Tag the tested commit, attach the verified archives and checksums to the release, and publish the matching catalog and release notes. Switch the install guide to registry commands only when those commands resolve.

If a release breaks an app, restore the previous working tags for all three packages, deprecate the affected versions with a migration note and issue a new patch. Published version numbers cannot be reused.
