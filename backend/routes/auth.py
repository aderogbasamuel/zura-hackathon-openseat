"""FR-1 auth, /api/me, /api/me/rides and /api/meta."""
from flask import Blueprint, jsonify
from flask_jwt_extended import create_access_token, jwt_required
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from constants import (
    AREAS, BANDS, CATEGORIES, DIRECTIONS, MAX_SEATS_PER_RIDE, MAX_SPONSORED_SEATS,
    MIN_COST_PER_SEAT, ROLES, SPONSOR_CAPS, STATUSES, ZONES,
)
from models import Booking, Ride, User, db
from routes.common import (
    ApiError, checkin_dict, current_user, event_dict, json_body, ride_dict, user_private,
)

bp = Blueprint("auth", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    return jsonify(status="ok")


@bp.get("/meta")
def meta():
    return jsonify(
        roles=list(ROLES),
        categories=list(CATEGORIES),
        zones=list(ZONES),
        areas=[{"name": name, "zone": zone} for name, zone in AREAS.items()],
        bands=[{"name": name, "cap": cap} for name, cap in BANDS.items()],
        min_cost_per_seat=MIN_COST_PER_SEAT,
        max_seats_per_ride=MAX_SEATS_PER_RIDE,
        sponsor_caps=list(SPONSOR_CAPS),
        max_sponsored_seats=MAX_SPONSORED_SEATS,
        directions=list(DIRECTIONS),
        statuses=list(STATUSES),
    )


def _auth_response(user, status=200):
    token = create_access_token(identity=str(user.id))
    return jsonify(token=token, user=user_private(user)), status


@bp.post("/auth/signup")
def signup():
    data = json_body()
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = data.get("role")
    if not name:
        raise ApiError("Name is required")
    if "@" not in email:
        raise ApiError("A valid email is required")
    if len(password) < 6:
        raise ApiError("Password must be at least 6 characters")
    if role not in ROLES:
        raise ApiError("Role must be rider, driver or sponsor")
    if User.query.filter_by(email=email).first():
        raise ApiError("An account with this email already exists", 409)

    user = User(name=name, email=email, password_hash=generate_password_hash(password), role=role)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise ApiError("An account with this email already exists", 409)
    return _auth_response(user, 201)


@bp.post("/auth/login")
def login():
    data = json_body()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user = User.query.filter_by(email=email).first()
    if user is None or not check_password_hash(user.password_hash, password):
        raise ApiError("Wrong email or password", 401)
    return _auth_response(user)


@bp.get("/me")
@jwt_required()
def me():
    return jsonify(user=user_private(current_user()))


@bp.get("/me/rides")
@jwt_required()
def my_rides():
    """Rides I drive plus rides I've booked, soonest first."""
    user = current_user()
    items = []
    for ride in Ride.query.filter_by(driver_id=user.id).all():
        items.append({**ride_dict(ride, user), "my_role": "driver", "my_checkin": None,
                      "can_check_in": False, "event": event_dict(ride.event)})
    for booking in Booking.query.filter_by(rider_id=user.id).all():
        ride = booking.ride
        items.append({
            **ride_dict(ride, user),
            "my_role": "rider",
            "my_checkin": checkin_dict(booking.checkin),
            "can_check_in": ride.status == "completed" and booking.checkin is None,
            "event": event_dict(ride.event),
        })
    items.sort(key=lambda r: r["departs_at"])
    return jsonify(rides=items)
