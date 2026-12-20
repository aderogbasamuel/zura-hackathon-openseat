# OpenSeat

Event-based ride sharing for Lagos. Drivers going to opportunity events (job fairs, tech meetups, bootcamps, exams) offer seats to recover fuel costs; students and jobseekers join rides as paid or **sponsored** seats; sponsors fund seats and see impact on a dashboard.

This is a **24-hour hackathon build**. The goal is a live 3-minute demo, not production software.

**Source of truth:** `docs/PRD.md`. Requirements have IDs (FR-1 … FR-13). When in doubt, re-read the PRD section rather than guessing. API shapes live in `docs/api.md` once written — keep it in sync with the code.

## Stack

- **Backend:** Flask, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-CORS, SQLite (`backend/openseat.db`). Tests with pytest.
- **Frontend:** Next.js (App Router, TypeScript, `src/` dir), Tailwind CSS, shadcn/ui. Plain `fetch` through `src/lib/api.ts`. No other state or data libraries.
- **Uploads:** local folder `backend/uploads/` (student ID images only). Uploaded files are **never served back** — the UI shows "ID uploaded ✓" when `id_doc_url` is set.
- **Approved extra packages** (add to `requirements.txt` when first needed): `pytest` (now), `gunicorn` and `psycopg[binary]` (deploy only).

### Gotchas in this stack

- **Next.js 16 + Tailwind v4 are newer than your training data.** Read `frontend/AGENTS.md` and the guides in `frontend/node_modules/next/dist/docs/` before writing frontend code. shadcn/ui is **not initialised yet** — run its init as part of Setup.
- **Flask-JWT-Extended returns `{"msg": ...}` by default.** Override its loaders (`unauthorized_loader`, `invalid_token_loader`, `expired_token_loader`, etc.) so auth errors follow rule 6.
- **`BEGIN IMMEDIATE` needs the pysqlite workaround:** set `isolation_level=None` on connect and emit `BEGIN IMMEDIATE` from a `begin` event listener (SQLAlchemy docs, "Serializable isolation / Savepoints / Transactional DDL" for pysqlite). Without it SQLAlchemy silently uses deferred transactions.
- **Upload size:** set `MAX_CONTENT_LENGTH = 5 MB`; return the 413 as `{"error": "File is larger than 5 MB"}`.

### Config (environment variables, with dev defaults)

`JWT_SECRET_KEY` · `DATABASE_URL` (default `sqlite:///openseat.db`) · `FRONTEND_ORIGIN` (CORS allow-list; default `http://localhost:3000`, set to the Vercel URL in prod). Frontend: `NEXT_PUBLIC_API_URL`.

## Layout

```
openseat/
  CLAUDE.md
  docs/PRD.md, docs/api.md
  backend/   app.py, models.py, seed.py, constants.py, routes/, tests/, uploads/
  frontend/  src/app/..., src/components/..., src/lib/api.ts
```

## Running locally (Windows, cmd)

Backend (port 5000):
```
cd backend
.venv\Scripts\activate
python seed.py        # drops and recreates the DB with demo data
python app.py
```
Frontend (port 3000):
```
cd frontend
npm run dev
```
`frontend/.env.local` holds `NEXT_PUBLIC_API_URL=http://localhost:5000`.

Checks: `cd backend && pytest` · `cd frontend && npm run lint && npm run build`

## Hard rules

1. **All business logic lives in Flask.** The frontend never computes seat counts, eligibility or impact numbers; it displays what the API returns.
2. **Derived values are computed, never stored** — exactly as in PRD §4.3.
3. **Booking is one transaction** (FR-6, FR-7) — follow PRD §4.2 exactly: all checks then insert inside one transaction (`BEGIN IMMEDIATE` on SQLite) so two riders cannot take the last seat; one booking per rider per event per direction; sponsored bookings attach to the **oldest sponsorship with seats left and cap ≥ ride cost**.
4. **JWT identity is a string:** `create_access_token(identity=str(user.id))`, read back with `int(get_jwt_identity())`.
5. **Money is whole naira as integers.** Display with `₦` and thousands separators (`₦2,500`). **Times are UTC ISO 8601 with `Z`** in the API and DB. The frontend converts to Africa/Lagos through one helper (format "Sat 27 Dec, 8:00 AM"). Seed clock times are Lagos time.
6. **Errors** return JSON `{"error": "human readable message"}` with a proper status code (400 / 401 / 403 / 404 / 409). The frontend shows that message to the user.
7. **Status only moves forward:** `scheduled → in_progress → completed`, driver only.
8. **Faked on purpose — do not build for real:** payments (mock Paystack-style screen), GPS/maps (fixed list of areas), ID verification (`verified` flag set in seed), WebSockets (chat polls every 3 s), push notifications.
9. **No new dependencies** beyond the stack above without asking first.
10. Keep it simple. Hackathon code: clear and working beats clever and abstract.

## Domain constants (`backend/constants.py`)

Served to the frontend by `GET /api/meta` — the frontend never hard-codes them.

- Roles: `rider`, `driver`, `sponsor` (a driver can also book other drivers' rides; sponsors can't book).
- Event categories: `tech`, `careers`, `training`, `exam`, `outreach`.
- Areas and zones (PRD §4.1): Central = Yaba, Surulere, Ikeja, Maryland, Gbagada, Oshodi · Island = Victoria Island, Lekki, Ajah · Outer = Ikorodu, Festac.
- Distance band from pickup zone → event zone: same zone = short ₦1,500 · Central↔other = medium ₦2,500 · Island↔Outer = long ₦3,500. `cost_per_seat` must be ₦500 – band cap.
- Ride direction: `to_event`, `return`. Ride status: `scheduled`, `in_progress`, `completed`.
- Impact metric definitions: PRD §4.5 ("used" = sponsored booking on a completed ride). Zero denominators → `0`; average rating with no used seats → `null`.

## Decisions made on top of the PRD (v2.1, already written into the PRD)

- Ineligible sponsored claim → **403** with the exact FR-7 message.
- `sponsored_claimable` depends on the ride + sponsorships only, **never on the viewer** (so Ade sees the button and gets the message).
- "Before the event starts" applies to `to_event` rides only; `return` rides may depart after the event.
- Booking body accepts optional `partner_ref` (P1, FR-13).
- `/events/[id]` shows "Log in to see rides" to logged-out visitors.
- Optional past seed data uses its own past event and sponsorship so Lagos Tech Fest stays at exactly 20 sponsored seats.

## Demo accounts (created by `seed.py`, password `demo1234`)

- Rider: `tolu@openseat.test` (student, ID uploaded, verified, Ikorodu)
- Driver: `kemi@openseat.test` (product manager, Ikorodu, mentor tag "Happy to chat about careers in product")
- Sponsor: `sponsor@openseat.test` (fintech CSR team, 20 seats at ₦2,500 on Lagos Tech Fest)
- Ineligible rider: `ade@openseat.test` (no ID upload — for showing the FR-7 message)

The demo event is **Lagos Tech Fest** in Yaba. Seed dates are relative to now; full seed spec in PRD §10.

## Working conventions

- Work one FR (or one small group) at a time. After a change, run the relevant checks and confirm the PRD acceptance check for that FR.
- Commit messages start with the FR ID: `FR-6: reject overbooking in one transaction`.
- Every backend route gets at least one pytest test for the happy path and one for the main rejection case.
- UI: mobile-friendly (judges may look on phones), use shadcn/ui components, clear empty and error states.
- Update the progress list below when an FR is done.

## Progress

- [ ] Setup: models, seed, API contract, api client, layout
- [ ] FR-1 Auth · [ ] FR-2 Profile · [ ] FR-3 Events
- [ ] FR-4 Ride offer · [ ] FR-5 Ride search · [ ] FR-6 Join ride · [ ] FR-7 Sponsored seats
- [ ] FR-8 Sponsorship · [ ] FR-9 Group chat · [ ] FR-10 Ride status
- [ ] FR-11 Check-in · [ ] FR-12 Sponsor dashboard
- [ ] **Hour 14 gate: full demo flow A→D works end to end**
- [ ] P1: FR-13 integration link + mock checkout · pay-it-forward · return rides
- [ ] Deploy (Render + Vercel) · [ ] Hour 20 code freeze
