"""Shared helpers: errors, parsing, derived values (PRD §4.3) and JSON serializers."""
from datetime import datetime, timezone

from flask import request
from flask_jwt_extended import get_jwt_identity

from constants import AREAS, BANDS, NEXT_STATUS, band_for
from models import User, db


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def iso(dt):
    return dt.isoformat(timespec="seconds") + "Z" if dt else None


def parse_utc(value, field):
    if not isinstance(value, str) or not value:
        raise ApiError(f"{field} is required")
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise ApiError(f"{field} must be a date-time like 2026-12-27T07:00:00Z")
    if dt.tzinfo is None:
        raise ApiError(f"{field} must include a timezone, e.g. 2026-12-27T07:00:00Z")
    return dt.astimezone(timezone.utc).replace(tzinfo=None)


def parse_int(value, field):
    if isinstance(value, bool):
        raise ApiError(f"{field} must be a whole number")
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.strip().isdigit():
        return int(value)
    raise ApiError(f"{field} must be a whole number")


def naira(amount):
    return f"₦{amount:,}"


def first_name(user):
    return user.name.split()[0] if user.name else "Someone"


def current_user():
    user = db.session.get(User, int(get_jwt_identity()))
    if user is None:
        raise ApiError("Please log in again", 401)
    return user


def get_or_404(model, obj_id, label):
    obj = db.session.get(model, obj_id)
    if obj is None:
        raise ApiError(f"{label} not found", 404)
    return obj


# ---------- derived values (computed on read, never stored) ----------

def ride_seats_left(ride):
    return ride.seats_total - len(ride.bookings)


def sponsorship_seats_left(sponsorship):
    return sponsorship.seats_funded - len(sponsorship.bookings)


def event_sponsored_seats_left(event):
    return sum(sponsorship_seats_left(s) for s in event.sponsorships)


def qualifying_sponsorships(event, cost_per_seat):
    """Sponsorships with seats left and cap >= cost, oldest first (PRD §4.2 rule 5b)."""
    options = [
        s for s in event.sponsorships
        if sponsorship_seats_left(s) > 0 and s.cap_per_seat >= cost_per_seat
    ]
    return sorted(options, key=lambda s: (s.created_at, s.id))


def is_ride_member(ride, user):
    return ride.driver_id == user.id or any(b.rider_id == user.id for b in ride.bookings)


def my_booking_on(ride, user):
    if user is None:
        return None
    return next((b for b in ride.bookings if b.rider_id == user.id), None)


# ---------- serializers ----------

def profile_card(user):
    return {
        "id": user.id,
        "name": user.name,
        "role": user.role,
        "pickup_area": user.pickup_area,
        "occupation": user.occupation,
        "bio": user.bio,
        "photo_url": user.photo_url,
        "verified": user.verified,
        "mentor_tag": user.mentor_tag if user.role == "driver" else None,
    }


def user_private(user):
    return {
        **profile_card(user),
        "email": user.email,
        "is_student": user.is_student,
        "is_jobseeker": user.is_jobseeker,
        "id_doc_uploaded": bool(user.id_doc_url),
        "eligible_for_sponsored": user.eligible_for_sponsored,
        "created_at": iso(user.created_at),
    }


def event_dict(event, detail=False):
    data = {
        "id": event.id,
        "title": event.title,
        "venue": event.venue,
        "area": event.area,
        "zone": AREAS.get(event.area),
        "starts_at": iso(event.starts_at),
        "category": event.category,
        "organizer_name": event.organizer_name,
        "description": event.description,
        "image_url": event.image_url,
        "sponsored_seats_left": event_sponsored_seats_left(event),
    }
    if detail:
        caps = [s.cap_per_seat for s in event.sponsorships if sponsorship_seats_left(s) > 0]
        data["max_sponsored_cap"] = max(caps) if caps else None
    return data


def booking_dict(booking):
    return {
        "id": booking.id,
        "ride_id": booking.ride_id,
        "event_id": booking.event_id,
        "direction": booking.direction,
        "seat_type": booking.seat_type,
        "amount_naira": booking.amount_naira,
        "sponsorship_id": booking.sponsorship_id,
        "partner_ref": booking.partner_ref,
        "created_at": iso(booking.created_at),
    }


def checkin_dict(checkin):
    if checkin is None:
        return None
    return {
        "id": checkin.id,
        "booking_id": checkin.booking_id,
        "rating": checkin.rating,
        "attended": checkin.attended,
        "useful_connection": checkin.useful_connection,
        "created_at": iso(checkin.created_at),
    }


def ride_dict(ride, viewer=None):
    band = band_for(ride.pickup_area, ride.event.area)
    seats_left = ride_seats_left(ride)
    mine = my_booking_on(ride, viewer)
    return {
        "id": ride.id,
        "event_id": ride.event_id,
        "pickup_area": ride.pickup_area,
        "departs_at": iso(ride.departs_at),
        "seats_total": ride.seats_total,
        "seats_left": seats_left,
        "cost_per_seat": ride.cost_per_seat,
        "band": band,
        "band_cap": BANDS[band],
        "direction": ride.direction,
        "status": ride.status,
        "mentor_tag": ride.driver.mentor_tag,
        "driver": profile_card(ride.driver),
        # Depends on the ride and sponsorships only, never on the viewer (PRD §4.2).
        "sponsored_claimable": ride.status == "scheduled"
        and seats_left > 0
        and bool(qualifying_sponsorships(ride.event, ride.cost_per_seat)),
        "is_my_ride": viewer is not None and viewer.id == ride.driver_id,
        "my_booking": booking_dict(mine) if mine else None,
        # Seat map for the SeatRow UI: driver, then each booking, then open seats.
        "seats": (
            [{"kind": "driver", "initial": _initial(ride.driver)}]
            + [{"kind": b.seat_type, "initial": _initial(b.rider)} for b in ride.bookings]
            + [{"kind": "open", "initial": None}] * max(seats_left, 0)
        ),
    }


def _initial(user):
    return user.name[:1].upper() if user.name else None


def ride_detail_dict(ride, viewer):
    mine = my_booking_on(ride, viewer)
    is_driver = viewer.id == ride.driver_id
    return {
        **ride_dict(ride, viewer),
        "event": event_dict(ride.event),
        "riders": [profile_card(b.rider) for b in ride.bookings],
        "my_checkin": checkin_dict(mine.checkin) if mine else None,
        "can_check_in": bool(mine) and ride.status == "completed" and mine.checkin is None,
        "next_status": NEXT_STATUS.get(ride.status) if is_driver else None,
    }


def message_dict(message):
    return {
        "id": message.id,
        "ride_id": message.ride_id,
        "user_id": message.user_id,
        "user_name": message.user.name if message.user else None,
        "body": message.body,
        "is_system": message.is_system,
        "created_at": iso(message.created_at),
    }
