# Admin workspace implementation plan

> For agentic workers, use superpowers:subagent-driven-development. Follow the approved [design](../specs/2027-01-02-admin-workspace-design.md).

**Goal** Bring operational work into the first viewport for both administrators.

**Architecture** Keep each role's queries and navigation in its own feature. Scope dashboard layout through the active role. Use React 19, React Router, TanStack Query, Tailwind, Recharts, react-i18next and Playwright.

## Global constraints

Keep API contracts and permissions, use theme tokens, VI/EN keys and 44 px touch controls. Preserve existing workspace changes. Paths below start in `app/features/dashboard`.

- [x] **Super Admin** Show `DashboardMetrics` and grouped staffing warnings before setup in `super-admin/overview/views/super-admin-overview-view.tsx`. Open `departments?view=warnings` and preserve the source list when returning from department details.
- [x] **IT Admin** In `it-admin/overview/components/it-operations-overview.tsx`, filter exceptions with a known positive count. Share refresh with `it-usage-chart.tsx`, keep the legend and table in sync, and open `device-collectors/components/device-return-queue.tsx` with `returnOverdue=true`. Keep the filters when returning from device details.
- [x] **Navigation** Scope `dashboard-page.tsx`, `components/dashboard-header.tsx`, `components/admin-navigation-search.tsx` and sidebar styles to the two administrator roles. Use the current menu for keyboard search.
- [x] **Verification** Run `pnpm check` including type checking and `pnpm vitest run --config test/remaining-audit.config.ts`. Compare both overviews in Playwright with simulated API responses. Check keyboard navigation, the warning and return paths, and mobile overflow down to 320 px.
