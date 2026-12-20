"""FR-4 ride offer, FR-6/7 booking, FR-9 chat, FR-10 status, FR-11 check-in."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy.exc import IntegrityError

from constants import (
    AREAS, BANDS, DIRECTIONS, INELIGIBLE_MESSAGE, MAX_SEATS_PER_RIDE, MIN_COST_PER_SEAT,
    NEXT_STATUS, SEAT_TYPES, band_for,
)
from models import Booking, Checkin, Event, Message, Ride, db, utcnow
from routes.common import (
    ApiError, booking_dict, checkin_dict, current_user, first_name, get_or_404, json_body,
    message_dict, my_booking_on, naira, parse_int, parse_utc, is_ride_member,
    qualifying_sponsorships, ride_detail_dict, ride_seats_left,
)

bp = Blueprint("rides", __name__, url_prefix="/api")


def _member_ride(ride_id, user):
    ride = get_or_404(Ride, ride_id, "Ride")
    if not is_ride_member(ride, user):
        raise ApiError("Only the driver and booked riders can see this ride", 403)
    return ride


def _already_booked_message(direction):
    return ("You already have a seat to this event" if direction == "to_event"
            else "You already have a seat home from this event")


@bp.post("/rides")
@jwt_required()
def create_ride():
    user = current_user()
    if user.role != "driver":
        raise ApiError("Only drivers can offer rides", 403)
    data = json_body()

    event = get_or_404(Event, parse_int(data.get("event_id"), "event_id"), "Event")

    pickup_area = data.get("pickup_area")
    if pickup_area not in AREAS:
        raise ApiError("Choose a pickup area from the list")

    direction = data.get("direction") or "to_event"
    if direction not in DIRECTIONS:
        raise ApiError("direction must be to_event or return")

    departs_at = parse_utc(data.get("departs_at"), "departs_at")
    if departs_at <= utcnow():
        raise ApiError("Departure time must be in the future")
    if direction == "to_event" and departs_at >= event.starts_at:
        raise ApiError("Departure time must be before the event starts")

    seats_total = parse_int(data.get("seats_total"), "seats_total")
    if not 1 <= seats_total <= MAX_SEATS_PER_RIDE:
        raise ApiError(f"Seats must be between 1 and {MAX_SEATS_PER_RIDE}")

    cost = parse_int(data.get("cost_per_seat"), "cost_per_seat")
    band = band_for(pickup_area, event.area)
    cap = BANDS[band]
    if not MIN_COST_PER_SEAT <= cost <= cap:
        raise ApiError(
            f"Cost per seat for a {band} trip must be between "
            f"{naira(MIN_COST_PER_SEAT)} and {naira(cap)}"
        )

    ride = Ride(driver_id=user.id, event_id=event.id, pickup_area=pickup_area,
                departs_at=departs_at, seats_total=seats_total, cost_per_seat=cost,
                direction=direction, status="scheduled")
    db.session.add(ride)
    db.session.commit()
    return jsonify(ride=ride_detail_dict(ride, user)), 201


@bp.get("/rides/<int:ride_id>")
@jwt_required()
def get_ride(ride_id):
    user = current_user()
    return jsonify(ride=ride_detail_dict(_member_ride(ride_id, user), user))


@bp.patch("/rides/<int:ride_id>/status")
@jwt_required()
def update_status(ride_id):
    user = current_user()
    ride = get_or_404(Ride, ride_id, "Ride")
    if ride.driver_id != user.id:
        raise ApiError("Only the driver can change the ride status", 403)
    expected = NEXT_STATUS.get(ride.status)
    if expected is None:
        raise ApiError("This ride is already completed")
    if json_body().get("status") != expected:
        raise ApiError(f"A {ride.status} ride can only move to {expected}")

    ride.status = expected
    text = (f"{first_name(user)} started the ride 🚗" if expected == "in_progress"
            else "Ride completed 🎉 Riders can now check in.")
    db.session.add(Message(ride_id=ride.id, body=text, is_system=True))
    db.session.commit()
    return jsonify(ride=ride_detail_dict(ride, user))


@bp.post("/rides/<int:ride_id>/bookings")
@jwt_required()
def create_booking(ride_id):
    """PRD §4.2. On SQLite every transaction starts with BEGIN IMMEDIATE (see app.py),
    so all checks below and the insert run under one write lock."""
    user = current_user()  # first query: opens the BEGIN IMMEDIATE transaction
    if user.role not in ("rider", "driver"):
        raise ApiError("Sponsors can't book seats", 403)
    ride = get_or_404(Ride, ride_id, "Ride")

    data = json_body()
    seat_type = data.get("seat_type")
    if seat_type not in SEAT_TYPES:
        raise ApiError('seat_type must be "paid" or "sponsored"')

    # 1. Not the driver of this ride.
    if ride.driver_id == user.id:
        raise ApiError("You can't book a seat on your own ride")
    # 2. Ride is scheduled.
    if ride.status != "scheduled":
        raise ApiError("This ride is no longer taking bookings")
    # 3. Seats left.
    if ride_seats_left(ride) <= 0:
        raise ApiError("This ride is full", 409)
    # 4. One booking per rider per event per direction.
    if Booking.query.filter_by(rider_id=user.id, event_id=ride.event_id,
                               direction=ride.direction).first():
        raise ApiError(_already_booked_message(ride.direction), 409)
    # 5. Sponsored: eligible rider + oldest qualifying sponsorship.
    sponsorship = None
    if seat_type == "sponsored":
        if not user.eligible_for_sponsored:
            raise ApiError(INELIGIBLE_MESSAGE, 403)
        options = qualifying_sponsorships(ride.event, ride.cost_per_seat)
        if not options:
            raise ApiError("No sponsored seats are left for this ride", 409)
        sponsorship = options[0]

    partner_ref = data.get("partner_ref")
    partner_ref = partner_ref.strip()[:100] or None if isinstance(partner_ref, str) else None

    booking = Booking(ride_id=ride.id, rider_id=user.id, event_id=ride.event_id,
                      direction=ride.direction, seat_type=seat_type,
                      sponsorship_id=sponsorship.id if sponsorship else None,
                      amount_naira=ride.cost_per_seat, partner_ref=partner_ref)
    db.session.add(booking)
    db.session.add(Message(ride_id=ride.id, body=f"{first_name(user)} joined the ride 👋",
                           is_system=True))
    try:
        db.session.commit()
    except IntegrityError:  # unique constraint backstop
        db.session.rollback()
        raise ApiError(_already_booked_message(ride.direction), 409)
    return jsonify(booking=booking_dict(booking), ride_id=ride.id), 201


@bp.get("/rides/<int:ride_id>/messages")
@jwt_required()
def list_messages(ride_id):
    user = current_user()
    ride = _member_ride(ride_id, user)
    after_id = request.args.get("after_id", default=0, type=int)
    messages = (Message.query.filter(Message.ride_id == ride.id, Message.id > after_id)
                .order_by(Message.id).limit(200).all())
    return jsonify(messages=[message_dict(m) for m in messages], status=ride.status)


@bp.post("/rides/<int:ride_id>/messages")
@jwt_required()
def post_message(ride_id):
    user = current_user()
    ride = _member_ride(ride_id, user)
    body = (json_body().get("body") or "").strip()
    if not body:
        raise ApiError("Message can't be empty")
    if len(body) > 1000:
        raise ApiError("Message must be 1000 characters or less")
    message = Message(ride_id=ride.id, user_id=user.id, body=body, is_system=False)
    db.session.add(message)
    db.session.commit()
    return jsonify(message=message_dict(message)), 201


@bp.post("/bookings/<int:booking_id>/checkin")
@jwt_required()
def checkin(booking_id):
    user = current_user()
    booking = get_or_404(Booking, booking_id, "Booking")
    if booking.rider_id != user.id:
        raise ApiError("You can only check in for your own booking", 403)
    if booking.ride.status != "completed":
        raise ApiError("You can check in once the ride is completed")
    if booking.checkin is not None:
        raise ApiError("You've already checked in for this ride", 409)

    data = json_body()
    rating = parse_int(data.get("rating"), "rating")
    if not 1 <= rating <= 5:
        raise ApiError("Rating must be between 1 and 5")
    attended, useful = data.get("attended"), data.get("useful_connection")
    if not isinstance(attended, bool) or not isinstance(useful, bool):
        raise ApiError("attended and useful_connection must be true or false")

    record = Checkin(booking_id=booking.id, rating=rating, attended=attended,
                     useful_connection=useful)
    db.session.add(record)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise ApiError("You've already checked in for this ride", 409)
    return jsonify(checkin=checkin_dict(record)), 201
