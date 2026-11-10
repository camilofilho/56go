# 56GO Etapa 2 «Cuentas de cliente» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let anyone create a free customer account (email and password, or Google), give them a «Mi cuenta» page, and require a session to use a tool, while the admin panel stays staff-only.

**Architecture:** Same static site and Supabase project as stage 1. `profiles.role` gains `cliente` as the default; panel access now depends on a staff role instead of the `active` flag, which becomes "suspended". Customer pages live in `site/cuenta/`. The home page never loads the Supabase client: it reads only whether a stored session exists, and sends people to the account pages.

**Tech Stack:** unchanged from stage 1 (HTML/CSS/ES modules, vendored supabase-js UMD, `node --test` + Playwright on Chrome, SQL checks through the Supabase connector).

**Spec:** `docs/superpowers/specs/2026-11-10-56go-etapa2-cuentas-cliente-design.md`

## Global Constraints

- Every Global Constraint of the stage 1 plan still applies (Spanish copy, brand colors, AA contrast, no CDN, publishable key only, reduced motion, content readable without JS, floating windows on `<dialog>`).
- New accounts: `role = 'cliente'`, `active = true`. Nobody can change their own `role` or `active` from the browser.
- A customer never sees panel markup. A suspended account reads nothing.
- Sign-up and password-recovery answers never reveal whether an email is registered.
- The marketing-consent checkbox is unchecked by default; consent is stored as a timestamp.
- Return destinations (`destino`) are honored only for same-origin paths that are not sign-in, sign-up or password pages.
- `privacidad.html` carries `noindex` and a visible «Borrador» notice.
- Studio data stays in the browser; the on-screen demo notice remains.
- No secret (SMTP password, Google client secret) in code, repo or chat.

## Review Focus

1. A customer opens `/admin/` directly: sees «Esta cuenta no tiene acceso al panel» with a link to «Mi cuenta», is not signed out, and no panel markup is shown. (Task 6)
2. Signing in with an email that was never confirmed: says «Confirma tu correo para entrar» and offers to resend, rather than "wrong password". (Task 3)
3. Saving business details fails (connection drops): the fields keep what was typed and a retry message appears. (Task 4)
4. Sign-up with an email that already has an account: same «Te enviamos un correo…» answer as a new one. (Task 3)
5. `destino` pointing at another site or at a sign-in page after login or Google return: ignored, lands on «Mi cuenta». (Task 2)

---

### Task 1: Database — customer role, business fields, staff rule

**Files:** Create `supabase/migrations/0006_customer_accounts.sql`, `supabase/tests/0004_customer_accounts.sql`. Modify `supabase/tests/0001_profiles_rls.sql` (defaults changed).

**Interfaces — Produces:** `profiles.role` in (`cliente`,`ventas`,`editor`,`admin`) default `cliente`; `active` default `true`; columns `business_name`, `industry`, `comuna`, `phone` (text, default `''`), `marketing_consent_at`, `onboarded_at` (timestamptz null); `private.is_staff() returns boolean`; `admin_update_profile` accepts `cliente`; `handle_new_user` fills `full_name` from metadata `full_name` or `name`.

- [ ] **Step 1: failing test** `0004_customer_accounts.sql` (one transaction, rollback): users C1, C2 (clients), V (ventas), A (admin), S (suspended client). Raise unless: new accounts are `cliente` and active; C1 selects 1 row; C1 updates own `business_name`, `industry`, `comuna`, `phone`, `marketing_consent_at`, `onboarded_at`, `full_name`; C1 cannot update `role`, `active` or `email`; C1 cannot update C2; V selects exactly the client rows plus own (not A); V cannot update C1; A selects all; S selects 0; `admin_update_profile(C1,'ventas',true)` by A works and by V raises; `admin_update_profile(C1,'cliente',false)` by A suspends; `private.is_staff()` is true for V and A, false for C1 and S.
- [ ] **Step 2:** run with `execute_sql`. Expected: fails (column or role missing).
- [ ] **Step 3:** write and apply the migration: column grants `update (full_name, business_name, industry, comuna, phone, marketing_consent_at, onboarded_at)`; select policy = own active row, or `is_admin()`, or (`app_role() = 'ventas'` and target `role = 'cliente'`).
- [ ] **Step 4:** rerun 0004 and the updated 0001. Expected: both pass, 0 rows left. Run security advisors; fix findings.
- [ ] **Step 5:** commit.

### Task 2: Access rules in the browser

**Files:** Modify `site/js/access.js`, `tests/access.test.cjs`.

**Interfaces — Produces:** `STAFF_ROLES = ['admin','editor','ventas']`; `isStaff(profile): boolean`; `decideAccess(session, profile, area?: 'panel' | 'cuenta', requiredRoles?: string[]): 'allow' | 'login' | 'inactive' | 'forbidden'` (`'panel'` requires staff; default area `'cuenta'`); `safeReturn(destination, baseHref, fallback): string` (same-origin path, not `entrar|registro|restablecer|login`); `safeDestination` kept for the admin login and now also rejecting non-panel paths as before; `ROLE_LABELS.cliente = 'Cliente'`; `hasStoredSession(storage, projectRef): boolean`.

- [ ] failing tests → implement → pass → commit. Tests include: `decideAccess(S, cliente, 'panel') === 'forbidden'`; `decideAccess(S, cliente) === 'allow'`; `decideAccess(S, {role:'ventas',active:true}, 'panel', ['admin']) === 'forbidden'`; `safeReturn('https://evil.test/x', base, '/cuenta/')` → `/cuenta/`; `safeReturn('//evil.test', …)` → fallback; `safeReturn('/cuenta/entrar.html', …)` → fallback; `safeReturn('/studio.html#contactos', …)` → `/studio.html#contactos`.

### Task 3: Sign-up, sign-in, Google, shared password page

**Files:** Create `site/cuenta/registro.html`, `site/cuenta/entrar.html`, `site/cuenta/restablecer.html`, `site/js/cuenta/registro.js`, `site/js/cuenta/entrar.js`, `site/css/cuenta.css`, `tests/cuenta-auth.test.cjs`. Modify `site/js/auth.js`, `site/js/admin/reset.js` → moved to `site/js/cuenta/reset.js`, `site/admin/restablecer.html` (becomes a redirect that keeps hash and query), `site/js/auth-forward.js`, `site/js/admin/login.js`, `tests/helpers/supabase-mock.cjs`, `tests/login.test.cjs`.

**Interfaces — Produces in `auth.js`:** `signUp(name, email, password, returnTo): Promise<{ok, reason?: 'weak'|'rate'|'network'}>`; `signInWithGoogle(returnTo): Promise<{ok, reason?: 'network'}>`; `resendConfirmation(email, returnTo)`; `signIn` reasons gain `'unconfirmed'` and `'rate'`, and it now returns `{ok: true, profile}`; `updateMyProfile(fields): Promise<{ok, reason?: 'network'|'session'}>`; `siteUrl(path): string` (absolute URL from the site root, derived from the module's own URL). Email links and Google return to `cuenta/index.html?destino=…`; recovery returns to `cuenta/restablecer.html`.

- [ ] failing tests: sign-up sends one `/auth/v1/signup` with name in metadata and shows «Te enviamos un correo para confirmar tu cuenta»; same text when the API answers as for an existing email; password under 8 characters is refused locally; 429 shows the rate message; «Continuar con Google» navigates to `/auth/v1/authorize` with `provider=google` and a `redirect_to` on our origin ending in `cuenta/index.html`; sign-in success goes to `safeReturn(destino)` default `/cuenta/`; `email_not_confirmed` shows «Confirma tu correo para entrar» and a resend button that calls `/auth/v1/resend`; suspended account is signed out and told; `admin/restablecer.html#access_token=x` lands on `cuenta/restablecer.html#access_token=x`; home page invite hash forwards to `cuenta/restablecer.html`; staff login page with a customer account shows «Esta cuenta no tiene acceso al panel» with a link to `../cuenta/` and does not call logout.
- [ ] implement → pass → full suite → commit.

### Task 4: «Mi cuenta» and welcome window

**Files:** Create `site/cuenta/index.html`, `site/js/cuenta/account.js`, `tests/cuenta.test.cjs`.

- [ ] failing tests: no session → redirect to `entrar.html?destino=…`; with session and `onboarded_at` null the welcome dialog opens with the consent box unchecked; «Ahora no» PATCHes `onboarded_at` only; «Guardar» PATCHes the four fields, `onboarded_at`, and `marketing_consent_at` only when ticked; with `onboarded_at` set no dialog opens; with `?destino=/studio.html` and onboarding done (or just finished) the page goes to the studio; editing details and saving sends a PATCH and shows «Guardado»; a failed PATCH keeps typed values and shows the retry message; unticking consent sends `marketing_consent_at: null`; a staff account sees a link to `../admin/`, a customer does not; «Mis herramientas» lists the studio with a «Demostración» tag; sign-out returns to the home page.
- [ ] implement → pass → commit.

### Task 5: Tool gating and header state

**Files:** Modify `site/js/layout.js`, `site/js/home.js`, `site/js/cards.js`, `site/studio.html`, `site/js/studio/app.js` (guard only), `site/index.html` (prerender), `tests/home.test.cjs`, `tests/studio.test.cjs`.

- [ ] failing tests: header shows «Entrar» (to `cuenta/entrar.html`) without a stored session and «Mi cuenta» with one; in the studio tool's detail, without session the button reads «Crea tu cuenta gratis para usarla» and opens a window with «Continuar con Google» (→ `cuenta/registro.html?google=1&destino=…`), «Registrarme con mi correo» and «Ya tengo cuenta»; with a session it reads «Abrir el estudio»; the hero «Probar la demo» follows the same rule; `studio.html` without session redirects to `cuenta/entrar.html?destino=…studio.html` and never shows the app; with a session it shows the app; `registro.html?google=1` starts the Google flow on load; the no-JS and prerender-drift tests still pass.
- [ ] implement → `npm run prerender` → pass → commit.

### Task 6: Panel — staff guard, Clientes, team-only Usuarios

**Files:** Modify `site/admin/index.html`, `site/js/admin/shell.js`, `site/js/admin/users.js`; create `site/js/admin/customers.js`; modify `tests/admin.test.cjs`.

- [ ] failing tests: customer session on `/admin/` shows the no-access message and link, no logout call, panel root still hidden; «Clientes» visible to admin and ventas, absent for editor; it lists only `cliente` rows with name, email, business, rubro, comuna, date and consent; search filters by name, email or business ignoring accents; empty state; «Usuarios» lists only staff rows; admin can open a client and assign a team role (RPC `admin_update_profile`), ventas cannot (no edit control).
- [ ] implement → pass → commit.

### Task 7: Privacy draft, guide, wrap-up

**Files:** Create `site/privacidad.html`; modify `docs/guia-etapa1.md` → `docs/guia.md`, footer link in `layout.js` (+ prerender), `tests/home.test.cjs`.

- [ ] failing tests: `privacidad.html` has `noindex`, the «Borrador» notice, and the contact address; footer links to it; registration page links to it.
- [ ] implement; rewrite the guide (SMTP, Google, redirect URLs, sign-up stays open, first admin, adding team members from Clientes).
- [ ] full suite + both SQL checks; final whole-branch review; fix pass; republish preview; package the site.
