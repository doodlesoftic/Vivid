# Vivid Task Reward Portal — Comprehensive QA Test Plan

> **Safety Gate:** Every mutating test MUST run ONLY against a separate **staging/test Supabase project** configured in `.env.test.local`. `playwright.config.ts` hard-aborts if `NEXT_PUBLIC_SUPABASE_URL` references production (`dzhujvyycmancmxcixuj`).

## 1. System Inventory

### Routes
- **Public / Auth:** `/`, `/register`, `/pending`, `/forgot-password`, `/reset-password`, `/admin/login`
- **User Portal (approved users):** `/home`, `/tasks`, `/tasks/[id]`, `/my-tasks` (+ `/completed`, `/rejected` redirects), `/wallet`, `/notifications`, `/profile`, `/help`
- **Admin Portal (admins only):** `/admin`, `/admin/users`, `/admin/tasks`, `/admin/tasks/new`, `/admin/tasks/[id]/edit`, `/admin/completions`, `/admin/withdrawals`, `/admin/notifications`
- **API Routes:** `/api/proofs/upload`, `/api/proofs/[filename]`, `/api/tasks/image`
- **Edge Functions:** `admin-create-user`, `admin-delete-user`

### Database Tables & Core RPCs
- **Tables:** `profiles`, `categories`, `tasks`, `task_submissions`, `wallet_transactions`, `withdrawal_requests`, `notifications`, `activity_logs`, `app_settings`
- **RPCs:** `get_task_taken_slots`, `start_task`, `submit_proof`, `cancel_task`, `approve_submission`, `reject_submission`, `update_my_upi_id`, `request_withdrawal`, `accept_withdrawal`, `approve_withdrawal`, `reject_withdrawal`, `delete_task_permanently`

### Test Accounts (Created in Staging Only)
| Role | Purpose | Status |
| --- | --- | --- |
| Admin | Portal admin QA | `role=admin`, `status=approved` |
| New User | Signup → approval flow | `role=user`, `status=pending` |
| Active User A | Primary task, proof, wallet & withdrawal flows | `role=user`, `status=approved` |
| Active User B | Concurrent last-slot race test & cross-user isolation | `role=user`, `status=approved` |
| Blocked User | Blocked login & session enforcement test | `role=user`, `status=blocked` |

---

## 2. Numbered Test Cases

### Auth & Access Control
| ID | Scenario | Steps | Expected Result | Status |
| --- | --- | --- | --- | --- |
| TC-01 | User signup validation | Submit empty, invalid email, short password, mismatched confirm, duplicate phone/email | Inline errors shown; no account created | NOT TESTED |
| TC-02 | Signup creates pending user | Register valid new user | Redirects to `/pending` showing under-process screen; wallet balance = `0` | NOT TESTED |
| TC-03 | Unapproved user blocked from portal | Visit `/home`, `/tasks`, `/wallet` as pending user | Redirected to `/pending`; no user data accessible | NOT TESTED |
| TC-04 | Admin approves user | Admin approves pending user in `/admin/users` | User instantly gains access to `/home` | NOT TESTED |
| TC-05 | Blocked user cannot log in | Attempt login as blocked user | Clear blocked error message; no access | NOT TESTED |
| TC-06 | Wrong password / non-existent email | Submit invalid credentials | Clear error message; no session created | NOT TESTED |
| TC-07 | Normal user cannot access `/admin` | Navigate to `/admin`, `/admin/users`, `/admin/completions`, `/admin/withdrawals` as user | Redirected / denied; no admin data leaked | NOT TESTED |
| TC-08 | Cross-user data isolation | User A attempts to read User B proof/submission/wallet via direct URL or API | Denied by RLS / server checks | NOT TESTED |
| TC-09 | Logout & session expiry | Click Log out, then press Back button | Session cleared; redirects to login | NOT TESTED |
| TC-10 | Forgot / reset password UI | Open `/forgot-password` and `/reset-password` (emails disabled/mocked on staging) | Forms validate cleanly without console errors | NOT TESTED |

### User Portal
| ID | Scenario | Steps | Expected Result | Status |
| --- | --- | --- | --- | --- |
| TC-11 | Home dashboard rendering | Load `/home` as active user | Welcome message, golden wallet balance, status strip, 16:10 recommended cards, grouped activity | NOT TESTED |
| TC-12 | Tasks filters, search & URL sync | Search, filter category/status, sort, refresh page | Results accurate; filters persist in URL; `Clear filters` resets | NOT TESTED |
| TC-13 | Task preview drawer | Click task card on `/tasks` | Side drawer (desktop) / bottom sheet (mobile) opens; Esc closes | NOT TESTED |
| TC-14 | Proof requirement validation | Submit missing text for `text`, missing image for `screenshot`, missing either for `both` | Rejected on BOTH form and server with clear error | NOT TESTED |
| TC-15 | Upload validation | Try invalid file type (`.txt`) or oversized image (`>5MB`) | Blocked with clear error | NOT TESTED |
| TC-16 | My tasks tabs & drawer | Check `In progress`, `In review`, `Completed`, `Rejected`; open details drawer | Status shows `"Completed"` (not `"Approved"`); timeline & proof visible | NOT TESTED |
| TC-17 | Wallet UPI masking & confirmation | Add/edit UPI ID (including `name-1@okaxis`), confirm modal | Validated & saved; masked on card; locked when withdrawal is pending | NOT TESTED |
| TC-18 | Wallet withdrawal double-click & insufficient balance | Try amount `> balance`; double-click confirm | Insufficient balance blocked; double-click creates only 1 request | NOT TESTED |
| TC-19 | Wallet CSV export | Switch tabs, filter date, click Export CSV | Downloads CSV matching filtered rows | NOT TESTED |
| TC-20 | Notifications filters & read state | Filter `All`, `Unread`, `Tasks`, `Coins`, `Withdrawals`; click row; Mark all read | UPI masked; unread badge updates; deleted-task notices hidden | NOT TESTED |
| TC-21 | Profile update & password change | Update name/phone/UPI; change password | Validated and persisted | NOT TESTED |

### Admin Portal
| ID | Scenario | Steps | Expected Result | Status |
| --- | --- | --- | --- | --- |
| TC-22 | Dashboard counts accuracy | Compare `Total users`, `Published tasks`, `Approved completions`, `Coins issued`, `Coins paid`, `Coins owed` with DB | Exact match including historical deleted-task rewards | NOT TESTED |
| TC-23 | Dashboard chart & date range | Toggle `7d`/`30d`/`90d`/`Custom` and 4 metrics | Updates bars & totals accurately; URL synced | NOT TESTED |
| TC-24 | Users table, drawer & bulk actions | Search, filter status/joined/balance, sort, paginate, open drawer tabs | Accurate results; URL synced | NOT TESTED |
| TC-25 | Admin Add/Edit/Block/Delete user | Create user, edit status, block with reason, test delete typing guard | Delete blocked until exact name typed; wallet never negative | NOT TESTED |
| TC-26 | Admin Tasks table/card & bulk actions | Toggle view, filter, duplicate, unpublish, publish, archive, delete confirm | Delete warns pending proofs & coins affected | NOT TESTED |
| TC-27 | Admin Completions split-pane review | Approve/Reject via drawer & shortcuts (`A`, `R`, `↑/↓`); double-click Approve | Coins credited exactly once; auto-advances to next pending; no UPI ID shown | NOT TESTED |
| TC-28 | Admin Withdrawals payout & reject | Accept → Mark Paid; Reject with preset reason | Paid updates user status; Reject refunds coins once | NOT TESTED |

### End-to-End Flows
| ID | Flow | Expected Result | Status |
| --- | --- | --- | --- |
| E2E-01 | Signup → Approve → Login | Full onboarding succeeds | NOT TESTED |
| E2E-02 | Publish task → Start → Submit → Approve | Coins credited once; both portals notified | NOT TESTED |
| E2E-03 | Reject proof → See reason → Resubmit → Approve | User sees reason & resubmits cleanly | NOT TESTED |
| E2E-04 | Withdrawal → Accept → Paid | Status updates on both portals; balance accurate | NOT TESTED |
| E2E-05 | Withdrawal → Reject | Coins refunded exactly once with reason | NOT TESTED |
| E2E-06 | Concurrent last-slot claim (User A & User B) | Only 1 succeeds; other gets task-full message | NOT TESTED |
| E2E-07 | Edit / Unpublish / Delete task while in progress | Graceful handling; earned coins preserved | NOT TESTED |
| E2E-08 | Block user while logged in | Session blocked from further actions/data | NOT TESTED |

### Responsive & UI Checks (Chrome + WebKit)
- Viewports: `1440×900`, `1024×768`, `768×1024`, `375×812`
- Checks: no horizontal overflow, no stretched empty card bottom space, no clipped text, no broken images, visible keyboard focus, zero console/network errors.
