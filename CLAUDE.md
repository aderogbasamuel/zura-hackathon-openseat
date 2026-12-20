# OpenSeat

Event-based ride sharing for Lagos. Drivers going to opportunity events (job fairs, tech meetups, bootcamps, exams) offer seats to recover fuel costs; students and jobseekers join rides as paid or **sponsored** seats; sponsors fund seats and see impact on a dashboard.

This is a **1-hour build** for a live 3-minute demo, not production software. The PRD was written for 24 hours; **this file overrides its scope**:
- Build only the demo path (PRD §6 Flows A–D) plus login and "My rides".
- **Cut:** ID upload (seed sets `id_doc_url`), profile editing, signup UI, all P1 items, deployment, the hour-by-hour plan in PRD §11.
- Tests: only the booking rules. Speed over polish; never break the demo path.

**Source of truth:** `docs/PRD.md`. Requirements have IDs (FR-1 … FR-13). When in doubt, re-read the PRD section rather than guessing. API shapes live in `docs/api.md` once written — keep it in sync with the code.

## Stack

- **Backend:** Flask, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-CORS, SQLite (`backend/openseat.db`). Tests with pytest.
- **Frontend:** Next.js (App Router, TypeScript, `src/` dir), Tailwind CSS, shadcn/ui. Plain `fetch` through `src/lib/api.ts`. No other state or data libraries.
- **Uploads:** local folder `backend/uploads/` (student ID images only).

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
5. **Money is whole naira as integers.** Display with `₦` and thousands separators (`₦2,500`).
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
- Impact metric definitions: PRD §4.5 ("used" = sponsored booking on a completed ride).

## Design system: "Danfo"

The look comes from the Lagos danfo bus: danfo yellow, hard black stripes, chunky signage lettering, and seats you can count. It should feel like Lagos transport signage, not a generic SaaS template. **Follow this on every screen.**

**Color.** Override the shadcn CSS variables in `globals.css` to use these:
| Token | Hex | Use |
|---|---|---|
| `danfo` | `#F7C600` | The bold colour: hero and event headers, the active nav item. Only one big yellow area per screen. |
| `road` | `#000000` | Headlines, primary buttons (black with white text), 2px borders on key cards, stripes |
| `kerb` | `#FFFFFF` | Page background |
| `concrete` | `#ECEDE8` | Secondary surfaces, inputs, other people's chat bubbles, empty seats |
| `tarmac` | `#4A4D52` | Body and secondary text |
| `go` | `#0E8A5F` | Sponsored seats and positive states only (sponsored badge, utilisation bar, success toasts) |
| `stop` | `#C8102E` | Errors only |
Never use gradients, coloured shadows, or yellow text on white.

**Type.** Use one family, **Archivo** via `next/font/google` with `axes: ['wdth']`, and vary its width:
- **Display (h1/h2):** wdth 125, weight 800, tight tracking (-0.02em), line-height 1.0–1.1. It should look like lettering on a bus.
- **Headings (h3), buttons, prices:** wdth 110, weight 700.
- **Body:** wdth 100, weight 400, 16px, line-height 1.55, max line length about 70 characters.
- **Scale:** 14 / 16 / 20 / 28 / 40 / 64 px (h1 is 40 on mobile, 64 on desktop).
- Use sentence case everywhere. No all-caps labels, no monospace, and no arrows (→) in buttons.

**Shape and depth.** There are no soft shadows. Depth comes from 2px black borders on the cards that matter (ride cards, the dashboard's headline numbers, dialogs). Plain lists sit on `concrete` with no border. Corner radius follows hierarchy: buttons 10px, cards 16px, seat chips 6px, badges full pill.

**Signature component: `SeatRow`.** This is the one memorable element. Every ride is shown as a row of literal seat squares (about 36px):
- the driver's seat: black, with their initial
- a taken paid seat: `tarmac` fill
- a taken sponsored seat: `go` fill, with the rider's initial
- an open seat: `concrete`, with a dashed black outline

Use it on ride cards, the ride group page and the landing hero. When a seat is claimed, it fills green with a short 150ms scale-up. That, plus one hero animation on page load, is the **only** motion in the app. Respect `prefers-reduced-motion`.

**Stripe.** One 12px danfo stripe (repeating black and yellow diagonal bands) marks the bottom of the hero and of event headers. Use it nowhere else.

**Screens**
- **Event page:** a yellow header block with the title in display type, venue and date, and a big "20 sponsored seats available" in black. Below it on white: the area filter as pill tabs, then the ride cards.
- **Ride card:** driver name and occupation, pickup area and time, `SeatRow`, price in heading type (or a green "Sponsored seat available" pill), the mentor tag as a quoted line in `tarmac`, and the primary action button.
- **Ride page:** a status pill (scheduled = concrete, in progress = danfo, completed = go). My chat bubbles are black with white text, others' are concrete, and system messages are small, centred and in `tarmac`.
- **Dashboard:** huge Archivo numbers in black with small labels below them in `tarmac`, a utilisation bar (`go` on `concrete`), and the per-event table on concrete.

**Copy.** Plain, warm, Lagos-specific, in active voice. The button says what happens ("Claim sponsored seat", "Start ride", "Fund 20 seats"), and the toast repeats it ("Seat claimed"). Empty states tell people what to do next ("No rides from Ajah yet. Try another area.").

**Quality floor:**
- Works at 375px.
- Visible focus rings (2px `road` outline, 2px offset).
- Tap targets at least 44px.
- Text contrast passes WCAG AA.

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
