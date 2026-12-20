"""SQLAlchemy models (PRD §7). Timestamps are naive UTC. Derived values are NOT stored."""
from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False)  # stored lowercase
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False)
    pickup_area = db.Column(db.String(50))
    occupation = db.Column(db.String(120))
    bio = db.Column(db.Text)
    photo_url = db.Column(db.String(500))
    is_student = db.Column(db.Boolean, nullable=False, default=False)
    is_jobseeker = db.Column(db.Boolean, nullable=False, default=False)
    id_doc_url = db.Column(db.String(500))
    verified = db.Column(db.Boolean, nullable=False, default=False)
    mentor_tag = db.Column(db.String(200))
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    __table_args__ = (db.CheckConstraint("role IN ('rider','driver','sponsor')"),)

    @property
    def eligible_for_sponsored(self):
        return (self.is_student or self.is_jobseeker) and bool(self.id_doc_url)


class Event(db.Model):
    __tablename__ = "events"
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    venue = db.Column(db.String(200), nullable=False)
    area = db.Column(db.String(50), nullable=False)
    starts_at = db.Column(db.DateTime, nullable=False)
    category = db.Column(db.String(20), nullable=False)
    organizer_name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    image_url = db.Column(db.String(500))

    sponsorships = db.relationship("Sponsorship", back_populates="event", order_by="Sponsorship.created_at")
    rides = db.relationship("Ride", back_populates="event")

    __table_args__ = (
        db.CheckConstraint("category IN ('tech','careers','training','exam','outreach')"),
    )


class Sponsorship(db.Model):
    __tablename__ = "sponsorships"
    id = db.Column(db.Integer, primary_key=True)
    sponsor_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    event_id = db.Column(db.Integer, db.ForeignKey("events.id"), nullable=False)
    seats_funded = db.Column(db.Integer, nullable=False)
    cap_per_seat = db.Column(db.Integer, nullable=False)
    amount_naira = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    sponsor = db.relationship("User")
    event = db.relationship("Event", back_populates="sponsorships")
    bookings = db.relationship("Booking", back_populates="sponsorship")


class Ride(db.Model):
    __tablename__ = "rides"
    id = db.Column(db.Integer, primary_key=True)
    driver_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    event_id = db.Column(db.Integer, db.ForeignKey("events.id"), nullable=False)
    pickup_area = db.Column(db.String(50), nullable=False)
    departs_at = db.Column(db.DateTime, nullable=False)
    seats_total = db.Column(db.Integer, nullable=False)
    cost_per_seat = db.Column(db.Integer, nullable=False)
    direction = db.Column(db.String(20), nullable=False, default="to_event")
    status = db.Column(db.String(20), nullable=False, default="scheduled")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    driver = db.relationship("User")
    event = db.relationship("Event", back_populates="rides")
    bookings = db.relationship("Booking", back_populates="ride", order_by="Booking.id")

    __table_args__ = (
        db.CheckConstraint("seats_total BETWEEN 1 AND 4"),
        db.CheckConstraint("direction IN ('to_event','return')"),
        db.CheckConstraint("status IN ('scheduled','in_progress','completed')"),
    )


class Booking(db.Model):
    __tablename__ = "bookings"
    id = db.Column(db.Integer, primary_key=True)
    ride_id = db.Column(db.Integer, db.ForeignKey("rides.id"), nullable=False)
    rider_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    # event_id and direction are copied from the ride so the DB enforces one booking
    # per rider per event per direction.
    event_id = db.Column(db.Integer, db.ForeignKey("events.id"), nullable=False)
    direction = db.Column(db.String(20), nullable=False)
    seat_type = db.Column(db.String(20), nullable=False)
    sponsorship_id = db.Column(db.Integer, db.ForeignKey("sponsorships.id"))
    amount_naira = db.Column(db.Integer, nullable=False)
    partner_ref = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    ride = db.relationship("Ride", back_populates="bookings")
    rider = db.relationship("User")
    sponsorship = db.relationship("Sponsorship", back_populates="bookings")
    checkin = db.relationship("Checkin", back_populates="booking", uselist=False)

    __table_args__ = (
        db.UniqueConstraint("rider_id", "event_id", "direction", name="uq_booking_rider_event_direction"),
        db.CheckConstraint("seat_type IN ('paid','sponsored')"),
    )


class Message(db.Model):
    __tablename__ = "messages"
    id = db.Column(db.Integer, primary_key=True)
    ride_id = db.Column(db.Integer, db.ForeignKey("rides.id"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"))  # null for system messages
    body = db.Column(db.String(1000), nullable=False)
    is_system = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    user = db.relationship("User")


class Checkin(db.Model):
    __tablename__ = "checkins"
    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey("bookings.id"), nullable=False, unique=True)
    rating = db.Column(db.Integer, nullable=False)
    attended = db.Column(db.Boolean, nullable=False)
    useful_connection = db.Column(db.Boolean, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    booking = db.relationship("Booking", back_populates="checkin")

    __table_args__ = (db.CheckConstraint("rating BETWEEN 1 AND 5"),)
