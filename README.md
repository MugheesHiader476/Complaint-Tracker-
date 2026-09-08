# CCTNS Case Operations Demonstrator

## 1. Project Overview

CCTNS Case Operations Demonstrator is a small browser-based application that demonstrates a deliberately limited slice of the Crime & Criminal Tracking Network and Systems (CCTNS) draft requirements. It supports complaint intake, investigation workflow updates, court-interaction recording, permission-filtered search, citizen acknowledgement tracking, role-based dashboards, and act/section configuration.

The implementation is intentionally a teaching and SQE demonstration artefact. It is not a production police system and contains fictional data only.

## 2. Selected Scope

### Functional Requirements

| Requirement ID | Original Requirement | Why Selected | Risk |
| -------------- | -------------------- | ------------ | ---- |
| A1 Registration | “Citizens can register their complaints with police…” and the module acts as an interface between police and citizens. | Strong form validation, success/error paths, persistence, and a visible acknowledgement. | The supplied PDF omits the separate A1 enclosure, so detailed fields are design assumptions. |
| A2 Investigation | The Investigation module “facilitates the investigation process” and automates tasks after Registration. | Provides a meaningful state workflow, assignments, notes, and invalid-transition tests. | Detailed process rules and stages are absent from the supplied PDF. |
| A3 Prosecution | The Prosecution module provides “a platform to record entries of the court interactions.” | Supports cross-entity validation and chronological boundary tests. | Court-entry fields are not defined in the supplied PDF. |
| A4 Search | Personnel can perform basic or advanced search by person, crime, modus operandi, property, etc., and view results by accused or case. | High GUI observability, filter combinations, empty states, and access-control testing. | This demonstrator implements only case and accused result modes and a subset of stated criteria. |
| A5 Citizen Interface | Citizens can obtain information or acknowledgements and police can respond to citizens. | Creates a distinct citizen workflow with identity matching and clear status feedback. | Identity verification is simplified for a classroom demo. |
| A6 Navigation | Role-based landing pages show assigned cases, alerts, pending tasks, and aid navigation. | Makes permissions and differing role views visible and viva-friendly. | Demo profile switching is not production authentication. |
| A7 Application Configuration | State-specific acts and sections can be created, updated, and deleted. | One bounded management feature provides CRUD coverage without overbuilding. | Only act/section records are configurable. |

### Non-Functional Requirements

| Requirement ID | Original Requirement | How Addressed/Evaluated |
| -------------- | -------------------- | ----------------------- |
| Audit Module 1 | The system must keep an unalterable audit trail of actions on critical entities, the initiating user, and date/time. | The app automatically appends audit entries for critical writes and exposes a read-only audit screen. Automated tests verify append behaviour. Browser storage remains a stated limitation. |
| Access Module 8 | “If a user performs a quick or advanced search, the System must never include in the search result list any record which the user does not have the right to access.” | Search results are filtered through the same case-access policy before text or advanced criteria are applied. Automated tests cover restricted visibility. |
| Ease of Use 1 | Error messages must be meaningful, with explanatory text and actions users can take. | Form and workflow errors state the reason and the corrective action in inline messages or feedback banners. Manual testing checks clarity and focus movement. |

## 3. Requirement Selection Justification

The seven selected functional requirements cover the seven functional modules actually described in the supplied 19-page PDF while limiting each to one demonstrable workflow. Only A7 is a pure CRUD requirement, so the maximum-three CRUD rule is met. The scope emphasizes validation, workflow transitions, calculations of dashboard totals, permissions, cross-feature interaction, success/error states, and testable search behaviour. The three NFRs are observable and measurable without inventing unavailable performance or availability thresholds.

## 4. AI-Assisted Development Assumptions

| ID | Assumption | Basis | Reason |
| -- | ---------- | ----- | ------ |
| A1 | The pasted assignment brief is treated as the assignment authority because no SE3002 Assignment PDF was present in the workspace. | Unsupported | Work could proceed only by using the explicit constraints supplied in text. |
| A2 | The seven module descriptions are treated as A1–A7 functional requirements because the separate detailed enclosures referenced by the PDF were not supplied. | Unsupported | Exact enclosed requirement IDs and wording are unavailable; the limitation must not be hidden. |
| A3 | Browser `localStorage` provides persistence for this demonstrator. | Explicit Design Decision | It keeps setup small and supports repeatable GUI demonstrations without infrastructure. |
| A4 | Three fictional demo profiles represent administrator, inspector, and officer access. A profile selector replaces real authentication. | Unsupported | The available SRS describes roles and groups but not a classroom authentication flow. |
| A5 | Investigation stages are Registered, Under investigation, Evidence review, Charge sheet ready, and Closed; only adjacent forward moves or reopening from Closed are allowed. | Unsupported | The available SRS does not enumerate workflow stages, but A2 needs a testable visible workflow. |
| A6 | Citizens verify an acknowledgement using the acknowledgement ID and the last four digits of the recorded phone number. | Unsupported | The SRS requires acknowledgements/information but does not state a verification mechanism. |
| A7 | All names, stations, cases, phone numbers, court records, and acts in seed data are fictional demonstration content. | Explicit Design Decision | Real criminal or personal data must not be used. |
| A8 | A deleted act/section is soft-deleted and remains visible in audit history. | SRS | The architecture recommendations state that hard delete should not be allowed and rows should be soft-tagged. |
| A9 | IBM Plex Sans is used for the interface. | Explicit Design Decision | No product font is specified; the typeface is locally available and readable in data-heavy screens. |
| A10 | The supplied indigo/cyan/violet palette is the visual source of truth. | Explicit Design Decision | The assignment brief explicitly provides the palette. |
| A11 | Administrators can inspect the full audit trail; other demo users can inspect only events they initiated. | Unsupported | The available SRS requires authorized inspection but does not define the classroom-demo audit viewer policy. |
| A12 | Final polish uses a light navigation shell, the requested indigo/violet/cyan/emerald palette, and the existing local/system sans-serif stack. No font downloads or runtime dependencies are required. | Explicit Design Decision | Consistent, readable screens with simple local setup. |
| A13 | Date-only hearing and follow-up fields compare local calendar dates, including the incident day. Phone formatting may include spaces, brackets, hyphens and a leading plus, but never letters; a lookup suffix is exactly four digits. | Explicit Design Decision | Corrects validation gaps without changing the documented date and length boundaries. |
| A14 | Writes repeat validation and permissions at the repository boundary. Failed saves preserve the previous state and draft. Unreadable saved data is preserved and reported instead of silently replaced. | Explicit Design Decision | Prevents UI bypasses and false success after browser-storage failures. |
| A15 | Case reads are audited when a screen or query is opened, not during incidental rerenders. Demo reset preserves audit history and identifier sequences. | Explicit Design Decision | Completes the selected audit requirement within the browser-storage limitation. |
| A16 | Police may supply a citizen-facing response alongside the existing investigation update; private investigation notes are never displayed in citizen lookup. | SRS | A5 describes police responses to citizen enquiries; the existing data model already contains policeResponse. |

## 5. Design Decisions

- Stack: semantic HTML, CSS, and JavaScript ES modules with no runtime dependencies.
- Storage: versioned `localStorage` repository seeded with fictional records.
- Authentication: demonstrator-only profile selector; no passwords or external identity provider.
- Validation: pure domain functions run before every state write; UI exposes corrective messages.
- Navigation: one responsive dashboard shell with requirement-scoped views only.
- Architecture: UI rendering, domain rules, and storage are separate modules so the business logic can be tested without a browser.
- Security boundary: access filtering is centralized in the domain layer and reused by dashboard, search, investigation, and prosecution views.
- Final polish in progress: reusable field/table/button styling, accessible confirmation dialogs, dismissible feedback, draft retention, responsive navigation, and reduced-motion support. The selected seven FRs and three NFRs remain unchanged.

## 6. Requirement-to-UI Mapping

| Requirement | Screen / Component | Observable Behaviour |
| ----------- | ------------------ | -------------------- |
| A1 Registration | Complaints → Register complaint | Invalid data is rejected; a valid complaint creates a case and acknowledgement. |
| A2 Investigation | Investigations workspace | Authorized personnel add notes and move a case through allowed stages. |
| A3 Prosecution | Court interactions | Validated hearing entries appear chronologically against a selected case. |
| A4 Search | Search cases | Basic/advanced filters, case/accused modes, counts, and permission-safe empty states. |
| A5 Citizen Interface | Citizen acknowledgement | A citizen sees only a matched acknowledgement, current status, and police response. |
| A6 Navigation | Dashboard and profile selector | Metrics, assigned cases, alerts, and pending tasks change by profile. |
| A7 Configuration | Acts & sections | An administrator creates, edits, and soft-deletes configuration records. |
| Audit Module 1 | Audit trail | Critical writes appear automatically and cannot be edited in the UI. |
| Access Module 8 | Search and case workspaces | Unauthorized cases do not appear in counts, selectors, or search results. |
| Ease of Use 1 | Forms, banners, empty states | Messages explain the failure and the next corrective action. |

## 7. Application Screens

- Dashboard: role-aware metrics, assigned cases, alerts, and pending tasks.
- Complaints: complaint table and registration form with validation.
- Investigations: authorized-case selector, stage tracker, due date, and investigation notes.
- Court interactions: hearing form and chronological interaction history.
- Search cases: basic text query, advanced criteria, and case/accused result modes.
- Citizen acknowledgement: focused citizen lookup with privacy-preserving verification.
- Acts & sections: administrator-only configuration management.
- Audit trail: read-only event list with entity, action, actor, and timestamp filters.

## 8. Data Model

- `User`: id, name, role, station, group, permitted case IDs.
- `Case`: id, acknowledgement ID, complainant name, phone, category, incident date/time, station, description, status, assignee, accused, property, police response, due date, notes.
- `InvestigationNote`: id, text, author ID, created timestamp.
- `CourtInteraction`: id, case ID, court, hearing date, outcome, next hearing date, created by, created timestamp.
- `ActSection`: id, act name, section code, description, active flag.
- `AuditEvent`: id, action, entity type, entity ID, actor ID, timestamp, summary.
- `Alert`: id, user ID, severity, message.
- `Task`: id, user ID, label, due date, completed flag.

## 9. Validation and Business Rules

- Complaint name, phone, category, incident timestamp, station, and description are required.
- Phone numbers contain 10–15 digits; descriptions contain at least 20 characters.
- Incident timestamps cannot be in the future.
- Case and acknowledgement identifiers are generated and unique within the local dataset.
- Investigation changes require case access; stages follow the assumed transition policy in A5.
- Investigation notes contain at least 10 characters; due dates cannot be earlier than the incident date.
- Court hearing dates cannot predate the incident; a next hearing must be later than the hearing date.
- Search applies access filtering before all search criteria.
- Citizen lookup requires both a matching acknowledgement ID and phone suffix.
- Act name and section code are required; active act/section pairs are unique.
- Delete operations on act/section records are soft deletes.

## 10. NFR Implementation

- Audit Module 1: write operations call a single append-only audit function; the audit view offers no edit/delete controls. Administrators see all events while other profiles see their own. This is unalterable through the application, not against browser developer tools.
- Access Module 8: `canAccessCase` and `visibleCasesForUser` are the sole access policy and are called before search filtering.
- Ease of Use 1: validation returns field-specific errors; banners identify the reason and give a recovery action. Important actions produce success feedback.

## 11. Setup and Run Instructions

Prerequisites: Python 3 and a modern browser. Node.js 20+ is needed only for automated tests.

```bash
cd /home/mughees-haider/sqe1
python3 -m http.server 5173
```

Open `http://localhost:5173`.

To run automated tests:

```bash
cd /home/mughees-haider/sqe1
npm test
```

No database or environment configuration is required. Use “Reset demo data” in the profile menu to restore the seed dataset.

## 12. Demo Credentials

No password is required in this classroom demonstrator. Choose one fictional profile from the header:

- Mira Shah — Administrator — sees all cases and configuration.
- Priya Rao — Inspector — sees station-group cases.
- Arjun Mehta — Officer — sees explicitly assigned/permitted cases.

Citizen demonstration lookup: acknowledgement `ACK-260901-1042`, phone suffix `1042`.

## 13. Testing Notes

- Normal: register a complete complaint, advance an authorized case, add a court entry, and search using one criterion.
- Boundary: 10- and 15-digit phone values, 20-character descriptions, incident date equal to now, due date equal to incident date, next hearing one day later.
- Invalid/error: future incident, short description, skipped investigation stage, unauthorized case, duplicate act/section, wrong citizen phone suffix.
- System-level: create complaint → find it in search → update investigation → verify citizen status → confirm audit entries.
- Complex: combine person/category/property search filters while switching roles and result modes; confirm restricted records never enter results or totals.

Only actually executed baseline results are recorded below; later assignment test outcomes must be recorded separately and must not be fabricated.

Baseline verification executed on 8 September 2026:

- `npm test`: 15 tests executed, 15 passed, 0 failed.
- `npm run check`: syntax checks passed for all JavaScript modules.
- Headless Chrome: Dashboard, Complaints, Investigations, Court interactions, Search, Citizen acknowledgement, Acts & sections, and Audit trail rendered successfully at 1440 × 1100.
- Browser smoke flow: invalid complaint feedback, valid complaint creation, search, investigation update, court interaction, citizen lookup, act/section create and soft-delete, audit inspection, and unauthorized-search exclusion all passed with no uncaught runtime exception.

| Requirement | Implemented | UI Location | Verified |
| ----------- | ----------- | ----------- | -------- |
| A1 Registration | Yes | Complaints | Automated validation + browser create flow |
| A2 Investigation | Yes | Investigations | Automated transition tests + browser update flow |
| A3 Prosecution | Yes | Court interactions | Automated date tests + browser court-entry flow |
| A4 Search | Yes | Search cases | Automated combined-filter tests + browser search flow |
| A5 Citizen Interface | Yes | Citizen acknowledgement | Automated verification tests + browser lookup flow |
| A6 Navigation | Yes | Dashboard / global navigation | Eight-route headless rendering |
| A7 Configuration | Yes | Acts & sections | Automated duplicate test + browser create/soft-delete flow |
| Audit Module 1 | Yes | Audit trail | Browser inspection after critical writes |
| Access Module 8 | Yes | Search and case selectors | Automated access tests + restricted browser search |
| Ease of Use 1 | Yes | Validation messages and feedback | Invalid browser flow and rendered corrective messages |

## 14. Baseline Status

Baseline Status: FINAL POLISH IN PROGRESS

## 15. Known Limitations

- The SE3002 Assignment PDF and A1–A7 detailed functional enclosures were not supplied.
- `localStorage` is appropriate for a demonstrator but does not provide server-enforced security, multi-user concurrency, cryptographic audit immutability, backup, or legal admissibility.
- Authentication, email/SMS alerts, offline synchronization, multilingual UI, court integration, document upload, and full national/state deployment are outside the selected scope.
- The [newly created Figma file](https://www.figma.com/design/aAKW7BxBvO4wPcOhhKCfu0) is empty because the connected Starter plan reached its Figma MCP tool-call limit before canvas writes were allowed.

## 16. Project Structure

- `index.html`: application entry point and accessibility landmarks.
- `src/styles.css`: responsive visual system and component states.
- `src/domain.js`: pure validation, permission, workflow, search, and calculation rules.
- `src/store.js`: versioned persistence, seed data, write operations, and audit append.
- `src/app.js`: navigation, rendering, event handling, and user feedback.
- `src/views.js`: requirement-scoped screen renderers.
- `src/ui.js`: safe HTML, icon, date, status, and shared presentation helpers.
- `tests/domain.test.js`: automated domain-rule tests.
- `tests/browser-smoke.mjs`: dependency-free Chrome DevTools smoke flow used for baseline verification.
