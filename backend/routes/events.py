"""FR-3 events and FR-5 ride search."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from constants import AREAS, DIRECTIONS
from models import Event, Ride, utcnow
from routes.common import ApiError, current_user, event_dict, get_or_404, ride_dict

bp = Blueprint("events", __name__, url_prefix="/api")


@bp.get("/events")
def list_events():
    events = Event.query.filter(Event.starts_at > utcnow()).order_by(Event.starts_at).all()
    return jsonify(events=[event_dict(e) for e in events])


@bp.get("/events/<int:event_id>")
def get_event(event_id):
    return jsonify(event=event_dict(get_or_404(Event, event_id, "Event"), detail=True))


@bp.get("/events/<int:event_id>/rides")
@jwt_required()
def event_rides(event_id):
    user = current_user()
    get_or_404(Event, event_id, "Event")
    query = Ride.query.filter_by(event_id=event_id, status="scheduled")

    area = request.args.get("area") or None
    if area:
        if area not in AREAS:
            raise ApiError(f"Unknown area: {area}")
        query = query.filter_by(pickup_area=area)

    direction = request.args.get("direction") or None
    if direction:
        if direction not in DIRECTIONS:
            raise ApiError("direction must be to_event or return")
        query = query.filter_by(direction=direction)

    rides = query.order_by(Ride.departs_at).all()
    return jsonify(rides=[ride_dict(r, user) for r in rides])
