# Yonkoutmen launch task list

Work through one bounded change at a time. Each release needs focused regression checks, a production build, a reviewed diff and deployment verification. Keep existing campaign permissions, direct support payments, translations and navigation working throughout.

## Completed tasks

- [x] **1. Update and verify public campaign filters.** Category and Country use dropdowns; publication periods replace Status. Preserve department, state and city details in creation and campaign pages. The filters and expanded categories arrived in PRs #73 and #74. Verification covers date boundaries, country matching, search, reset, pagination and all four languages. Past periods exclude future publication dates, the mobile Filters button has an accessible name, and expired result-page links return to page one while preserving valid filters.

- [x] **2. Restore the regression suite.** Updated MFA mocks, campaign country/contact fixtures and the form test loader. Browser checks use the visible language control, current menu and named update fields. Regression coverage verifies that pending MFA blocks member writes, completed MFA permits them, challenge redirects preserve the destination, and missing private uploads or required campaign details prevent submission.

- [x] **3. Complete account data exports.** Exports include follows, profile and campaign conversations, comments, blocking preferences, submitted contact messages/reports and existing account/campaign records. A self-only snapshot returns complete collections without the Data API row cap. API and database MFA checks protect access; internal reviewer IDs and evidence hashes stay out, and protected table policies remain unchanged.

- [x] **4. Verify privileged action security.** Admin actions, database admin checks and sensitive account operations require completed MFA when a verified factor is enrolled. Missing or failed assurance lookups stop application operations. Current database roles and restrictions determine admin access; editable token metadata cannot grant it. Comment deletion remains limited to the author and active platform admins. Account session/activity, support anonymization and deletion helpers are private behind authenticated invoker wrappers; deletion keeps its server reauthentication, pending request and retained activity checks.

Validation on 2 December 2026: production build passed; `npm test` reports 68 passed, 0 failed and 5 checks skipped for separate browser/database runs. All 27 browser checks passed in four languages. Thirteen isolated admin/comment/account security checks and eight export/privacy checks passed, including direct requests that bypass page navigation, unfinished MFA, revoked roles, anonymous access and exports exceeding 1,000 comments. Hosted permission and unidentified-session checks passed without reading members' account contents or changing roles. The four exposed security-definer function warnings were resolved, with no new security advisories. Database setup and full migration replay remain under task 12.

## Next tasks

- [ ] **5. Add automated release checks.** Run the passing application suite and build in CI; add appropriate browser and isolated database checks before merging.
- [ ] **6. Complete live launch acceptance.** Record evidence for real authentication and email, private uploads, campaign review, operator details, backup restoration and support readiness. Production currently reports `launchReady:false`; enable launch only after the runbook conditions are met.
- [ ] **7. Add a Following view.** Let users revisit the profiles they follow. Define and verify privacy behavior before adding a campaign feed.
- [ ] **8. Add older history navigation.** Paginate profile conversations, admin users and support history rather than stopping at fixed limits; preserve stable ordering and authorization.
- [ ] **9. Add comment reporting.** Route reports to admin review without allowing campaign organizers to remove criticism. Treat replies as a separate follow-up after reporting works.
- [ ] **10. Improve background delivery timing.** Establish an appropriate retry schedule and verify duplicate prevention, provider failures and delayed retries without sending test messages to real users.
- [ ] **11. Add error monitoring.** Capture actionable application failures with private data removed, and verify alert delivery to the configured operator.
- [ ] **12. Make database setup reproducible.** Reconcile the schema snapshot and migration replay, then verify a clean installation and an upgrade against an isolated database.
- [ ] **13. Refresh project documentation.** Align branding, routes, setup instructions and schema guidance with the implemented application.

Live acceptance, monitoring destinations and provider configuration need actual operator information and access when their turn comes. Keep them pending until the evidence is available.
