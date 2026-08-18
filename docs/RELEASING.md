# Releasing ProofPatch

Only maintainers should publish a release. Never publish from a dirty working tree.

## Release checklist

1. Confirm `main` is synchronized with `origin/main` and GitHub Actions is green.
2. Confirm the version in `package.json` and the dated entry in `CHANGELOG.md` match.
3. Confirm the package name is still available or owned by the maintainer:

   ```bash
   npm view proofpatch version --registry=https://registry.npmjs.org
   ```

4. Run the complete local release verification:

   ```bash
   pnpm release:check
   ```

5. Inspect the tarball file list printed by `npm pack --dry-run` for unexpected or missing files.
6. Configure npm trusted publishing for `nekosensei2022/ProofPatch` before adding an automated publish workflow. Do not store a long-lived npm token in the repository.
7. Commit and push the release preparation, then wait for CI to pass.
8. Create an annotated `v0.1.0` tag and push it only when the package is ready to publish.
9. Publish the GitHub Release using the matching changelog entry.
10. Publish to npm, verify the public package page, and install it once from the official registry.

## Rollback

npm versions cannot be reused after publication. If a release is broken, deprecate it with a clear message and publish a corrected patch version. Do not delete or move an existing Git tag.
