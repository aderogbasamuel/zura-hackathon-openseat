# OpenSeat — Product Requirements Document (v2)

**Author:** Blessing Oluwagbogo Adetona · **Date:** 20 Dec 2026 · **Build:** 24-hour hackathon
**Status:** Build-ready. This version replaces v1 (PDF) as the source of truth.

> **One-liner:** Every empty seat going to an opportunity is a wasted opportunity.

### What changed from v1
- **Decided the open rules** that v1 left ambiguous: one booking per rider per event, how distance bands are worked out, how sponsor caps apply, what counts as a seat "used", and that there are no cancellations.
- **Added three endpoints** the screens need: `GET /api/meta`, `GET /api/me/rides` ("My rides") and `GET /api/rides/:id/summary`.
- **Chat polls by message id** instead of a timestamp, which is more reliable.
- **Seed dates are relative to today**, so events are always "upcoming" whenever the demo runs.
- **Exact metric definitions** for the sponsor dashboard.
- **v2.1 clarifications:** ineligible sponsored claim is a 403; `sponsored_claimable` ignores the viewer; `return` rides may depart after the event; optional `partner_ref` in the booking body; ID images are never served; zero-denominator metrics; ISO 8601 UTC timestamps; seed past data uses its own event and sponsorship.
- **Every FR has a testable acceptance check**, and every API route has a request and response shape.

---

## 1. Overview

**Problem.** A round trip from Ikorodu to Yaba can cost more than a student spends on food in a day. So people skip job fairs, tech meetups, bootcamps and scholarship exams. Meanwhile, many cars drive to those same events with empty seats, and organizers and sponsors have no easy way to pay for attendees' transport.

**Solution.** A ride platform organized around events:
- **Drivers** going to an event offer seats and recover fuel costs. Prices are capped at a fuel share, so drivers cost-share rather than profit.
- **Riders** join a ride by pickup area and time, either paying a share or claiming a **sponsored seat**.
- **Sponsors** (companies, NGOs, organizers) fund seats for students and jobseekers and watch the impact live.
- **Mentor tag:** drivers can say they're open to career chats, so the ride doubles as networking.

### Hackathon goals
1. **Demo the full journey live:** find event → claim sponsored seat → meet driver in chat → ride completes → impact recorded.
2. **Show three-sided value:** the rider saves money, the driver recovers costs, the sponsor gets measurable impact.
3. **Show a credible path to users:** a one-link integration for ticketing platforms and organizers.

**Non-goals:** real payments or payouts, GPS and maps, native apps, automated ID verification, live dispatch, push notifications, dynamic pricing, cancellations and refunds.

---

## 2. Users and roles

| Role | Persona | Needs | Gets |
|---|---|---|---|
| Rider | Tolu, 20, UNILAG student in Ikorodu | A safe, affordable way to reach Lagos Tech Fest in Yaba | A free or shared seat, a ride group, a possible mentor |
| Driver | Kemi, product manager in Ikorodu | Fuel costs back on a trip she's already making | A fuel contribution, an optional chance to mentor |
| Sponsor | A fintech's CSR team | Proof its money reached real students | Funded seats, a live impact dashboard |
| Organizer | Lagos Tech Fest team | More of its target audience attending | A ride link on its event page (P1) |

**Role rules**
- Each user has exactly one role: `rider`, `driver` or `sponsor`. Organizers are not users in the MVP; they're represented by seeded events and the integration link.
- A driver may also book seats on other drivers' rides, but never on their own ride.
- Sponsors cannot book seats or offer rides.

**Sponsored-seat eligibility:** the rider has `is_student` or `is_jobseeker` set **and** has uploaded an ID image. `verified` is only a badge, set in seed data, and is **not** required to claim a seat.

---

## 3. Scope

### P0 — must work end to end by Hour 14 (built for real)
FR-1 to FR-12 (section 5).

### P1 — only after the Hour 14 gate passes
- FR-13: integration link and a mock ticketing checkout with a "Need a ride?" banner.
- Return rides ("Ride home") on the event page.
- Pay-it-forward: a paid rider can add ₦500 to the event's sponsored pool.
- Share-trip link: a read-only ride page for a trusted contact.
- Women-only ride option.

### Faked on purpose
| Thing | How it's faked |
|---|---|
| Payments | A Paystack-style mock screen with "Pay ₦X" that succeeds after about 1 second. No payment API. |
| Location | Pickup areas come from a fixed list. No GPS and no maps. |
| Verification | The `verified` flag is set in seed data. |
| Real-time | Chat and status are polled every 3 seconds. No WebSockets. |

---

## 4. Business rules (the logic everything depends on)

### 4.1 Areas and distance bands
Every pickup area and every event area comes from this list, each with a zone:

| Zone | Areas |
|---|---|
| Central | Yaba, Surulere, Ikeja, Maryland, Gbagada, Oshodi |
| Island | Victoria Island, Lekki, Ajah |
| Outer | Ikorodu, Festac |

The band is worked out from the zones of the **pickup area** and the **event area**:

| From → To | Band | Max cost per seat |
|---|---|---|
| Same zone | short | ₦1,500 |
| Central ↔ any other zone | medium | ₦2,500 |
| Island ↔ Outer | long | ₦3,500 |

- `cost_per_seat` must be between ₦500 and the band cap. The API rejects anything higher with a 400 error that names the cap.
- The frontend pre-fills the cap as a suggestion.
- **Demo check:** Ikorodu (outer) → Yaba (central) is medium, so ₦2,500 is allowed. ✅

### 4.2 Booking rules (FR-6, FR-7)
A booking succeeds only if **all** of these hold, checked and inserted inside **one transaction**:
1. The caller is a rider or a driver, and is not the driver of this ride.
2. The ride's status is `scheduled`.
3. Seats left on the ride is more than 0, where seats left = `seats_total` minus bookings on the ride.
4. The rider has no other booking for the **same event and the same direction**.
5. For a `sponsored` booking:
   - (a) The rider is eligible (section 2). If not, reject with **403** and exactly the FR-7 message.
   - (b) There is a sponsorship on this event with seats left **and** `cap_per_seat ≥ ride.cost_per_seat`.
   - If several sponsorships qualify, use the **oldest** (`created_at` ascending).

**What gets stored:**
- **Paid booking:** `amount_naira = ride.cost_per_seat`, `sponsorship_id = null`.
- **Sponsored booking:** `amount_naira = ride.cost_per_seat` (the sponsor covers it in full), `sponsorship_id` set.
- A seat whose cost is above every available cap can't be claimed as sponsored. The UI hides "Claim sponsored seat" on that ride.
- **`sponsored_claimable` depends only on the ride and the event's sponsorships** (ride has seats left and a qualifying sponsorship exists), **never on the viewer's eligibility**. An ineligible rider still sees the button; clicking it returns the 403 above, and the UI shows the message with a link to `/profile`.
- **`partner_ref` (P1):** the booking body may include an optional `partner_ref` string, stored on the booking as-is.

**On SQLite:** start the transaction with `BEGIN IMMEDIATE`, so two requests can't both pass the checks for the last seat. On Postgres, use `SELECT … FOR UPDATE` on the ride row.

**After a successful booking:**
- The API posts a system message in the ride chat: "Tolu joined the ride 👋".
- The rider is taken to the ride group page.

There are no cancellations in the MVP.

### 4.3 Derived values (computed on read, never stored)
| Value | Formula |
|---|---|
| Ride `seats_left` | `seats_total` minus the ride's bookings |
| Sponsorship `seats_left` | `seats_funded` minus sponsored bookings that point to it |
| Event `sponsored_seats_left` | Sum of each sponsorship's `seats_left` for the event |

### 4.4 Ride status
Rides move `scheduled → in_progress → completed`, forward only, one step at a time. Only the ride's driver can change the status. Check-in opens only when the status is `completed`.

### 4.5 Impact metrics (FR-12), per sponsor
A **used** seat is a sponsored booking of this sponsor whose ride is `completed`.

| Metric | Definition |
|---|---|
| Seats funded | Sum of `seats_funded` |
| Seats claimed | Count of this sponsor's sponsored bookings |
| Seats used | Count of used seats |
| Utilisation | Seats used ÷ seats funded (as a %) |
| Riders reached | Distinct riders with a used seat |
| Naira covered | Sum of `amount_naira` on used seats |
| Attendance rate | Check-ins with `attended = true` ÷ seats used |
| Connections made | Check-ins with `useful_connection = true` on used seats |
| Average rating | Mean rating on check-ins for used seats |

The API returns these as totals plus a per-event breakdown.

**Zero denominators:** when seats funded is 0, utilisation is `0`; when seats used is 0, attendance rate is `0` and average rating is `null` (the UI shows "–").

---

## 5. Functional requirements

| ID | Feature | Requirement | Acceptance check |
|---|---|---|---|
| FR-1 | Auth | Email and password sign-up with name and role; log in; JWT (7-day expiry) stored in localStorage; log out | A new user can sign up, log out and log back in. A duplicate email gets a 409. A wrong password gets a 401. |
| FR-2 | Profile | Edit name, pickup area, occupation, bio and photo URL. Riders set student or jobseeker and upload an ID image (jpg, png, webp or pdf, ≤ 5 MB). Drivers set a mentor tag. | Profile card shows on the ride group page with a "Verified" badge when set. An upload over 5 MB is rejected. |
| FR-3 | Events | List upcoming events (title, venue, area, date, category, organizer, image, sponsored seats left), soonest first; event detail page | Lagos Tech Fest loads from the seed with 20 sponsored seats left. |
| FR-4 | Ride offer | A driver creates a ride: event, pickup area, departure time (in the future; for `to_event` rides also before the event starts — `return` rides may depart after it), seats 1–4, cost per seat (within the band cap), direction (`to_event` by default) | The ride appears on the event page after one refresh. Cost over the cap gets a 400. Seats = 5 gets a 400. |
| FR-5 | Ride search | Riders see an event's scheduled rides, optionally filtered by pickup area, showing driver summary, time, seats left, cost, band, mentor tag and whether a sponsored seat is claimable | The Ikorodu filter returns only Ikorodu rides. |
| FR-6 | Join ride | Join as a paid seat (after the mock payment) or a sponsored seat, following the 4.2 rules | Overbooking, double-booking on the same event, booking your own ride and booking a non-scheduled ride are all rejected (409 or 400). |
| FR-7 | Sponsored seats | A claim needs an eligible rider and a qualifying sponsorship; it records the sponsorship | The pool drops by exactly 1. An ineligible rider sees "Sponsored seats are for students and jobseekers with an uploaded ID. Update your profile." and a link to the profile. |
| FR-8 | Sponsorship | A sponsor funds N seats (1–200) for an event at a cap per seat (₦1,500, ₦2,500 or ₦3,500) after the mock payment; amount = N × cap | The event's pool increases by N. |
| FR-9 | Group chat | Ride members (driver and booked riders) post and read messages; the client polls every 3 s with `after_id`; system messages are styled differently | A message shows for the other member in under 5 s. Non-members get a 403. |
| FR-10 | Ride status | The driver moves the ride forward one step (4.4) | All members see the new status within 5 s. Skipping a step or going backward gets a 400. |
| FR-11 | Check-in | After completion, each booked rider submits once: rating 1–5, attended (yes/no), useful connection (yes/no) | A second submission gets a 409. Submitting before completion gets a 400. |
| FR-12 | Sponsor dashboard | Shows the 4.5 metrics for the logged-in sponsor; refreshes every 5 s | After a completed ride with a check-in, the numbers match the database. |
| FR-13 (P1) | Integration link | `/ride?event=<id>&ref=<partner>` redirects to the event page and stores the partner ref (frontend `sessionStorage`); any booking made in that session sends it as `partner_ref` in the booking body | The mock checkout banner opens the right event, and the booking records `partner_ref`. |

---

## 6. Core flows and demo script

The demo runs with three browser windows already logged in: **sponsor**, **driver** and **rider**. Reset the database first with `python seed.py`.

**Flow A — Sponsor funds seats.**
1. The sponsor opens Lagos Tech Fest and clicks **Sponsor seats**.
2. They choose 20 seats at ₦2,500 each, see the total of ₦50,000, and confirm the mock payment.
3. The event now shows **40 sponsored seats available**: 20 from the seed plus 20 new.

**Flow B — Driver offers a ride** (pre-filled by the seed; shown, not typed live).
- Kemi's ride from Ikorodu is listed: 3 seats at ₦2,500, mentor tag "Happy to chat about careers in product".

**Flow C — Rider claims a sponsored seat.**
1. Tolu opens the event, filters by Ikorodu, and sees Kemi's ride with the mentor tag and a "Sponsored seat available" badge.
2. Tolu clicks **Claim sponsored seat**.
3. The seat is confirmed, the pool drops by 1, and Tolu lands in the ride group chat, where "Tolu joined the ride 👋" appears.
4. Kemi says hi from the driver window.

**Flow D — Ride and impact.**
1. Kemi clicks **Start ride**, then **Complete ride**.
2. Tolu checks in: 5 stars, "I attended", "I made a useful connection".
3. The sponsor dashboard ticks up: seats used, riders reached, naira covered, connections made.

**3-minute script**
| Time | Beat |
|---|---|
| 0:00–0:30 | Problem: transport cost decides who shows up to opportunities in Lagos. |
| 0:30–1:00 | Flow A: the sponsor funds 20 seats. |
| 1:00–1:20 | Flow B: Kemi's ride is already listed, with the mentor tag. |
| 1:20–2:10 | Flow C: Tolu claims a seat and meets Kemi in the chat. |
| 2:10–2:40 | Flow D: the ride completes, Tolu checks in, the dashboard moves. |
| 2:40–3:00 | Business model and the one-link integration. |

**Success test:** the judges see one seat go from sponsored to used, and the impact numbers change on screen.

---

## 7. Data model (SQLAlchemy, SQLite locally, Postgres when deployed)

| Table | Fields | Constraints and notes |
|---|---|---|
| users | id, name, email, password_hash, role, pickup_area, occupation, bio, photo_url, is_student, is_jobseeker, id_doc_url, verified, mentor_tag, created_at | email unique (stored lowercase); role in rider/driver/sponsor |
| events | id, title, venue, area, starts_at, category, organizer_name, description, image_url | area from 4.1; category in tech/careers/training/exam/outreach |
| sponsorships | id, sponsor_id → users, event_id → events, seats_funded, cap_per_seat, amount_naira, created_at | amount_naira = seats_funded × cap_per_seat |
| rides | id, driver_id → users, event_id → events, pickup_area, departs_at, seats_total, cost_per_seat, direction, status, created_at | seats_total 1–4; direction in to_event/return; status in scheduled/in_progress/completed |
| bookings | id, ride_id → rides, rider_id → users, event_id → events, direction, seat_type, sponsorship_id → sponsorships (nullable), amount_naira, partner_ref (nullable), created_at | unique (rider_id, event_id, direction); seat_type in paid/sponsored. `event_id` and `direction` are copied from the ride so the database can enforce the rule. |
| messages | id, ride_id → rides, user_id → users (nullable for system messages), body (≤ 1000 characters), is_system, created_at | polled by id |
| checkins | id, booking_id → bookings (unique), rating 1–5, attended, useful_connection, created_at | one per booking |

All timestamps are stored in UTC. The API sends and accepts them as ISO 8601 UTC strings ending in `Z` (e.g. `2026-12-27T07:00:00Z`). The frontend shows them in Africa/Lagos time (UTC+1, no DST) through one formatting helper.

---

## 8. API (Flask, under `/api`, JSON in and out)

- **Auth:** `Authorization: Bearer <token>` on protected routes.
- **Errors:** always `{"error": "message"}` with the right status code.
- **Full shapes:** request and response examples for every route go in `docs/api.md`.

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | /api/health | Anyone | Liveness check |
| GET | /api/meta | Anyone | Areas with zones, bands with caps, categories. The frontend never hard-codes these. |
| POST | /api/auth/signup | Anyone | `{name, email, password, role}` → `{token, user}` |
| POST | /api/auth/login | Anyone | `{email, password}` → `{token, user}` |
| GET | /api/me | Logged in | Current user, including an `eligible_for_sponsored` boolean |
| PATCH | /api/me | Logged in | Update profile fields |
| POST | /api/me/id-doc | Rider or driver | Multipart upload → `{id_doc_url}` |
| GET | /api/me/rides | Logged in | "My rides": rides I drive plus rides I've booked, each with event title, status, and my booking and check-in state |
| GET | /api/events | Anyone | Upcoming events with `sponsored_seats_left` |
| GET | /api/events/:id | Anyone | Event detail with `sponsored_seats_left` and `max_sponsored_cap` |
| GET | /api/events/:id/rides?area=&direction= | Logged in | Scheduled rides with `seats_left`, `band`, driver summary, `mentor_tag`, `sponsored_claimable` |
| POST | /api/rides | Driver | Create a ride offer |
| GET | /api/rides/:id | Ride member | Ride detail, event, driver and riders' profile cards, status, my booking, my check-in |
| PATCH | /api/rides/:id/status | Ride's driver | `{status}`, forward one step only |
| POST | /api/rides/:id/bookings | Rider or driver (not own ride) | `{seat_type: "paid" \| "sponsored", partner_ref?}` → booking |
| GET | /api/rides/:id/messages?after_id= | Ride member | Messages with id greater than `after_id`, plus the current ride status |
| POST | /api/rides/:id/messages | Ride member | `{body}` |
| POST | /api/bookings/:id/checkin | That booking's rider | `{rating, attended, useful_connection}` |
| POST | /api/sponsorships | Sponsor | `{event_id, seats_funded, cap_per_seat}` |
| GET | /api/sponsors/me/impact | Sponsor | Section 4.5 totals plus `per_event[]` |
| GET | /api/uploads/:filename | — | **Not built.** ID images are never displayed (an `<img>` can't send a Bearer token). The UI shows "ID uploaded ✓" based on `id_doc_url` being set. |
| GET | /ride?event=&ref= | Anyone (P1) | Integration redirect (FR-13) |

---

## 9. Screens (Next.js App Router)

| Route | Who | Contents |
|---|---|---|
| `/` | Anyone | Hero with the one-liner, how it works in three steps, upcoming events, sign-up CTA |
| `/signup`, `/login` | Anyone | Forms; signup includes a role picker |
| `/events` | Anyone | Event cards with a sponsored-seats badge |
| `/events/[id]` | Anyone, actions by role | Event info; **Sponsor seats** (sponsor); **Offer a ride** (driver); rides list with area filter and **Claim sponsored seat** / **Pay ₦X** (rider). Logged-out visitors see a "Log in to see rides" state instead of the list (the rides endpoint needs login). |
| `/pay` (or a dialog) | Rider, sponsor | Mock Paystack-style payment screen |
| `/rides/[id]` | Members | Status pill, pickup and time, profile cards, chat, driver status buttons, check-in card once completed |
| `/my-rides` | Logged in | Output of `/api/me/rides` |
| `/profile` | Logged in | Profile edit; eligibility checklist and ID upload for riders; mentor tag for drivers |
| `/dashboard` | Sponsor | Stat tiles, utilisation bar, per-event table, live refresh |
| `/partner/checkout` | Anyone (P1) | Mock ticketing checkout with the "Need a ride?" banner |

**UI requirements**
- Works at 375 px width.
- Every list has an empty state, and every action has loading and error states.
- Money is shown as `₦2,500`.
- Times are shown like "Sat 27 Dec, 8:00 AM".

---

## 10. Technical architecture

The Next.js frontend talks over REST and JSON to the Flask API, which talks to SQLite (or Postgres) and the uploads folder. The ticketing partner page links into the frontend with one URL.

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router, TypeScript), Tailwind, shadcn/ui, `fetch` through `src/lib/api.ts` |
| Backend | Flask, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-CORS; pytest |
| Database | SQLite locally (`backend/openseat.db`); Postgres via `DATABASE_URL` when deployed |
| Uploads | `backend/uploads/` |
| Hosting | Vercel (frontend), Render (Flask with gunicorn) |

**Seed (`backend/seed.py`)** drops and recreates the whole database. All dates are relative to the moment it runs.

Clock times in the seed are **Lagos time** and are converted to UTC when stored (10:00 Lagos = 09:00 UTC).

**Events**
| Event | Area | When | Category |
|---|---|---|---|
| Lagos Tech Fest | Yaba | +7 days, 10:00 | tech |
| UNILAG Career Fair | Yaba | +10 days | careers |
| Data Skills Bootcamp | Ikeja | +5 days | training |
| Scholarship Aptitude Exam | Surulere | +12 days | exam |
| Lekki Youth Outreach | Lekki | +14 days | outreach |

**Drivers:** 6 drivers with rides across those events, including:
- **Kemi** (verified), from Ikorodu to Lagos Tech Fest, departing +7 days 08:00, 3 seats at ₦2,500, mentor tag "Happy to chat about careers in product".
- At least one other ride from a different area to the same event, so the area filter has something to filter out.

**Demo accounts** (password `demo1234`)
| Role | Email | Details |
|---|---|---|
| Rider | `tolu@openseat.test` | Student, ID uploaded, verified, Ikorodu, no bookings |
| Driver | `kemi@openseat.test` | The Kemi ride above |
| Sponsor | `sponsor@openseat.test` | 20 seats at ₦2,500 on Lagos Tech Fest |

**Extra seed accounts:**
- `ade@openseat.test`: a rider with no ID upload, for showing the ineligible message.
- A few riders with completed past rides and check-ins, so the dashboard isn't all zeros (optional). These must use a **separate past event** (−7 days, not shown in `/api/events`) and a **separate sponsorship** by the demo sponsor on that past event, so the Lagos Tech Fest pool stays at exactly 20.

---

## 11. Build plan (24 hours, two gates)

| Phase | Hours | Backend | Frontend | Product and pitch |
|---|---|---|---|---|
| Setup | 0–2 | Models, seed, CORS, JWT, `/api/meta`, `docs/api.md` | App shell, API client, auth context, nav | Lock the demo story, seed content, name and logo |
| Core | 2–8 | FR-1 to FR-7, booking tests first | Auth pages, profile, events, offer ride, ride list, join | Copy, key screens, start the deck |
| Full flow | 8–14 | FR-8 to FR-12 | Sponsor flow, ride page, chat, status, check-in, dashboard, my rides | Test every flow as each role, log bugs |
| **Gate: Hour 14** | | | **Flows A–D work end to end, three times in a row, from a fresh seed** | |
| Polish and P1 | 14–20 | FR-13, return rides, deploy to Render | Mock checkout, pay-it-forward, polish, deploy to Vercel | Record a backup demo video, prepare judge Q&A |
| **Gate: Hour 20** | | | **Code freeze: bug fixes only** | |
| Demo prep | 20–24 | Fix bugs, reset seed | Phone-size checks | Rehearse the script at least 3 times |

With three people, split them as backend, frontend, and product and pitch, and stagger sleep in 2–3 hour shifts between Hours 14 and 20. Solo with Claude Code, work through the CLAUDE.md progress list in order.

---

## 12. Success metrics and judging story

**Product metrics:** section 4.5 (utilisation, riders reached, attendance rate, connections made, naira covered).

**Business model (one slide)**
- Sponsors pay for seats plus a 10% platform fee, from CSR, recruitment or event marketing budgets.
- Paid riders pay a small booking fee on top of the fuel share.
- Organizers and ticketing platforms integrate with one link, and later pay for attendance reporting.

| Criterion | What we show |
|---|---|
| Impact | A student reaches an opportunity at no cost, and the dashboard measures it |
| Innovation | Seat sponsorship plus ride-as-mentoring; Nigerian carpool apps focus on commutes and intercity trips |
| Feasibility | A working end-to-end flow on Next.js and Flask, built in 24 hours |
| Business viability | Sponsors and organizers pay, not only cash-strapped riders |
| Scalability | One-link integration for any ticketing platform or event page |

---

## 13. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Judges ask about safety with strangers | Verified badges, ratings, share-trip link (P1), women-only option (P1); explain how real ID checks would work |
| Looks like illegal ride-hailing | Cost-sharing: prices are capped at a fuel share by distance band, so drivers don't profit |
| Non-students abuse sponsored seats | ID upload now; school email or partner verification later |
| Empty platform | Sponsored seats bring riders; the organizer integration brings drivers who are already going |
| Live demo breaks | Fresh seed, pre-logged-in windows, a backup video, a local fallback if the deploy fails |
| Running out of time | Hour 14 P0 gate; P1 only after it passes |

## 14. Still open (decide before Hour 2)
- The hackathon's judging criteria and pitch length; adjust section 6 to fit.
- Team size and who owns backend vs. frontend.
- Paystack test mode: the default is **no**; the mock is enough.
- The final name: the default is **OpenSeat**.
