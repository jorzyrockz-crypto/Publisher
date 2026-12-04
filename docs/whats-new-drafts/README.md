# What's New drafts

A GitHub Actions workflow opens a **draft pull request** after each merged pull request to `master` that changes application files.

The draft captures the source PR, changed application paths, a suggested title/description, and an editorial checklist. It is deliberately not copied into the live What's New panel automatically: a merge can contain internal refactors, and PR descriptions are not guaranteed to describe verified user-visible behaviour.

To publish an entry:

1. Review the merged implementation and rewrite the draft in user-facing language.
2. Promote the approved item into `src/constants/whatsNewRelease.ts`.
3. Update `src/constants/currentRelease.ts` with a new monthly or patch release ID/label as appropriate.
4. Keep the current release within the existing 3–7 item limit and preserve the three-release history.
5. Run `npm run check:whatsnew`, typecheck, and the production build.

The workflow skips merges whose changed files are exclusively documentation, scripts, tests, fixtures, or GitHub configuration. It is idempotent on workflow retries: each source PR has one stable automation branch and draft PR.
