# External campaign listings

Yonkoutmen has a public curator profile at `/en/organizations/yonkoutmen` (also `fr`, `ht`, `es`). Admins manage its public bio and external listings at `/en/admin/external`. This is an admin-managed curator profile, not a new Auth account or a replacement for the original organizer.

Listings contain original summaries of public campaigns explicitly helping Haitians worldwide. Original organizers and platforms remain credited. Neutral square covers avoid reusing source photos. Donations open the original GoFundMe or Givebutter campaign; there are no local donation totals, payment forms, or verification badges on these listings.

Admins can create drafts, publish, edit and archive listings. Each save requires review of the source and Haitian beneficiary connection. Recheck source availability and archive listings that no longer belong in discovery. The source-check date is distinct from the original publication date; leave the publication date empty when unknown. Period filters use the original publication date, never the import date.

External listings appear separately on Donate and support category, country, search, period and emergency filters. Initial listings cover Haiti, the United States and the Dominican Republic. An initial Givebutter listing supports Konbit Haiti's Christmas camp; the ended Clean Ayiti Giving Tuesday page was excluded.

## Verification

- `npm test`
- `npm run test:browser` (local fixtures only)
- `FIVONINE_TEST_POSTGRES_IMAGE=postgres:17-alpine node scripts/test-external-security.cjs` (isolated Docker database)

Migration `20261203215733_curated_external_campaigns.sql` adds the two RLS-protected tables, invoker RPCs, grants and four initial listings. Existing admin authorization, banned-account checks, MFA assurance and audit records apply. It does not change native campaigns or their verification and payment workflows.
