> [!IMPORTANT]
> **Single-branch static site (`main`)** — Merging to `main` automatically deploys `gemmux.ellery.me` to Cloudflare Workers Static Assets. Keep changes minimal, verified with `pnpm run build`, and aligned across English and `zh/` Simplified Chinese pages.

## Summary

<!-- Briefly describe what documentation or metadata this PR updates and why. -->

## Verification Checklist

- [ ] `pnpm run build` passes with zero dead links or frontmatter errors
- [ ] English and Simplified Chinese (`zh/`) pages stay aligned
- [ ] Technical claims (endpoints, config keys, CLI flags) match `GemMux/GemMux` (`develop` / `main`)
- [ ] `wrangler.jsonc` remains pure static assets (zero Worker script entrypoint)
