"""FR-8 sponsorship and FR-12 impact dashboard (PRD §4.5)."""
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

from constants import MAX_SPONSORED_SEATS, SPONSOR_CAPS
from models import Booking, Event, Sponsorship, db
from routes.common import (
    ApiError, current_user, event_dict, get_or_404, iso, json_body, naira, parse_int,
    sponsorship_seats_left,
)

bp = Blueprint("sponsors", __name__, url_prefix="/api")


def sponsorship_dict(s):
    return {
        "id": s.id,
        "event_id": s.event_id,
        "seats_funded": s.seats_funded,
        "cap_per_seat": s.cap_per_seat,
        "amount_naira": s.amount_naira,
        "seats_left": sponsorship_seats_left(s),
        "created_at": iso(s.created_at),
    }


@bp.post("/sponsorships")
@jwt_required()
def create_sponsorship():
    user = current_user()
    if user.role != "sponsor":
        raise ApiError("Only sponsors can fund seats", 403)
    data = json_body()
    event = get_or_404(Event, parse_int(data.get("event_id"), "event_id"), "Event")
    seats = parse_int(data.get("seats_funded"), "seats_funded")
    if not 1 <= seats <= MAX_SPONSORED_SEATS:
        raise ApiError(f"You can fund between 1 and {MAX_SPONSORED_SEATS} seats")
    cap = parse_int(data.get("cap_per_seat"), "cap_per_seat")
    if cap not in SPONSOR_CAPS:
        raise ApiError("Cap per seat must be " + ", ".join(naira(c) for c in SPONSOR_CAPS[:-1])
                       + f" or {naira(SPONSOR_CAPS[-1])}")

    sponsorship = Sponsorship(sponsor_id=user.id, event_id=event.id, seats_funded=seats,
                              cap_per_seat=cap, amount_naira=seats * cap)
    db.session.add(sponsorship)
    db.session.commit()
    return jsonify(sponsorship=sponsorship_dict(sponsorship), event=event_dict(event, detail=True)), 201


def _metrics(sponsorships, bookings):
    """PRD §4.5. A 'used' seat is a sponsored booking whose ride is completed."""
    funded = sum(s.seats_funded for s in sponsorships)
    used = [b for b in bookings if b.ride.status == "completed"]
    checkins = [b.checkin for b in used if b.checkin is not None]
    ratings = [c.rating for c in checkins]
    return {
        "seats_funded": funded,
        "seats_claimed": len(bookings),
        "seats_used": len(used),
        "utilisation_pct": round(len(used) / funded * 100) if funded else 0,
        "riders_reached": len({b.rider_id for b in used}),
        "naira_covered": sum(b.amount_naira for b in used),
        "attendance_rate_pct": round(sum(c.attended for c in checkins) / len(used) * 100) if used else 0,
        "connections_made": sum(c.useful_connection for c in checkins),
        "average_rating": round(sum(ratings) / len(ratings), 1) if ratings else None,
        "amount_funded_naira": sum(s.amount_naira for s in sponsorships),
    }


@bp.get("/sponsors/me/impact")
@jwt_required()
def impact():
    user = current_user()
    if user.role != "sponsor":
        raise ApiError("Only sponsors have an impact dashboard", 403)
    sponsorships = Sponsorship.query.filter_by(sponsor_id=user.id).all()
    ids = [s.id for s in sponsorships]
    bookings = Booking.query.filter(Booking.sponsorship_id.in_(ids)).all() if ids else []

    per_event = []
    for event_id in sorted({s.event_id for s in sponsorships}):
        ev_sponsorships = [s for s in sponsorships if s.event_id == event_id]
        ev_bookings = [b for b in bookings if b.event_id == event_id]
        event = db.session.get(Event, event_id)
        per_event.append({
            "event": {"id": event.id, "title": event.title, "starts_at": iso(event.starts_at)},
            **_metrics(ev_sponsorships, ev_bookings),
        })
    per_event.sort(key=lambda e: e["event"]["starts_at"])
    return jsonify(totals=_metrics(sponsorships, bookings), per_event=per_event)
