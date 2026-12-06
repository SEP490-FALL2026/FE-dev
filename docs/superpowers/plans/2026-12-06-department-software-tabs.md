# Department software tabs implementation plan

**Goal:** Separate IT Admin department software configuration and manager proposals into two independently rendered tabs after selecting a department.

**Architecture:** Keep the existing department selection and authorization checks. `DepartmentSoftware` owns the shared heading, department context, and URL-backed segmented navigation. Extract configuration into its own component; mount only configuration or proposals. Reuse the existing proposal mutations and cache invalidation.

**Constraints:** Preserve existing workspace edits, generated API clients, VI/EN translations, and protected rule documents. Use existing IT Admin UI components. Do not create commits or change branches during this workspace edit.

- [x] Add component regression tests for independent queries, tab navigation, URL restoration, read-only access, and configuration refresh after accepting a proposal.
- [x] Run the tests against the existing implementation and confirm the missing navigation fails.
- [x] Extract configuration into `components/department-software-configuration.tsx` and add URL-backed tabs to `components/department-software.tsx` using `softwareView=proposals` (configuration is the default).
- [x] Remove the proposal section divider and add VI/EN tab labels and configuration heading.
- [x] Block tab and department navigation while configuration saves or proposal decisions are pending. An independently reviewed regression test failed before the fix and passed afterward.
- [x] Run related tests, typecheck, lint, formatting, and the repository check. Review the scoped diff and report failures outside the change.

Verification: 51 IT Admin catalog tests passed, including the initial six new tab tests. After the pending-navigation fix, all seven tab tests passed. Browser review used intercepted API fixtures on desktop and at 390px width, in EN/VI, and confirmed separate contents, no page overflow, and disabled navigation during a pending decision. Final typecheck, scoped ESLint/Prettier, and product build passed. Independent review found no remaining issues after the pending-navigation fix. The full repository check stopped at 39 formatting failures outside the edited files; the expanded related run had four failures in unchanged Manager/Employee tests using searchable selectors.
