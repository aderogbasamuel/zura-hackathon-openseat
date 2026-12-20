"""Drops and recreates the database with demo data (PRD §10).

Clock times are Lagos time (UTC+1) relative to today, stored as naive UTC.
Run: python seed.py
"""
from datetime import datetime, time, timedelta, timezone

from werkzeug.security import generate_password_hash

from models import Event, Ride, Sponsorship, User, db

LAGOS = timezone(timedelta(hours=1))
PASSWORD = "demo1234"


def lagos(days, hour, minute=0):
    day = datetime.now(LAGOS).date() + timedelta(days=days)
    local = datetime.combine(day, time(hour, minute), tzinfo=LAGOS)
    return local.astimezone(timezone.utc).replace(tzinfo=None)


def seed(app):
    with app.app_context():
        db.drop_all()
        db.create_all()
        password_hash = generate_password_hash(PASSWORD)

        def user(**kw):
            u = User(password_hash=password_hash, **kw)
            db.session.add(u)
            return u

        # ---- events ----
        tech_fest = Event(
            title="Lagos Tech Fest", venue="Landmark Hall, Herbert Macaulay Way", area="Yaba",
            starts_at=lagos(7, 10), category="tech", organizer_name="Lagos Tech Fest",
            description="Talks, demos and hiring booths from Lagos startups. Free for students.",
        )
        career_fair = Event(
            title="UNILAG Career Fair", venue="UNILAG Multipurpose Hall", area="Yaba",
            starts_at=lagos(10, 9), category="careers", organizer_name="UNILAG Career Services",
            description="Meet 60+ employers hiring graduates and interns.",
        )
        bootcamp = Event(
            title="Data Skills Bootcamp", venue="Ikeja Innovation Hub", area="Ikeja",
            starts_at=lagos(5, 9), category="training", organizer_name="DataLagos",
            description="A one-day hands-on bootcamp: spreadsheets, SQL and dashboards.",
        )
        exam = Event(
            title="Scholarship Aptitude Exam", venue="Surulere Exam Centre", area="Surulere",
            starts_at=lagos(12, 8), category="exam", organizer_name="Future Leaders Scholarship",
            description="Computer-based aptitude test for the 2027 scholarship cohort.",
        )
        outreach = Event(
            title="Lekki Youth Outreach", venue="Lekki Community Centre", area="Lekki",
            starts_at=lagos(14, 11), category="outreach", organizer_name="Lekki Youth Network",
            description="Mentoring circles, CV clinics and free lunch.",
        )
        db.session.add_all([tech_fest, career_fair, bootcamp, exam, outreach])

        # ---- demo accounts ----
        user(name="Tolu Adeyemi", email="tolu@openseat.test", role="rider", pickup_area="Ikorodu",
             occupation="Computer Science student, UNILAG", bio="200L student getting into tech.",
             is_student=True, id_doc_url="seed/tolu-student-id.jpg", verified=True)
        user(name="Ade Okafor", email="ade@openseat.test", role="rider", pickup_area="Ikorodu",
             occupation="Jobseeker", is_jobseeker=True)  # no ID upload -> ineligible
        sponsor = user(name="Brightpay CSR Team", email="sponsor@openseat.test", role="sponsor",
                       occupation="Fintech CSR", bio="We fund transport so talent can show up.")

        # ---- drivers ----
        kemi = user(name="Kemi Balogun", email="kemi@openseat.test", role="driver",
                    pickup_area="Ikorodu", occupation="Product Manager", verified=True,
                    bio="PM at a Lagos fintech. Driving to most tech events anyway.",
                    mentor_tag="Happy to chat about careers in product")
        chidi = user(name="Chidi Nwosu", email="chidi@openseat.test", role="driver",
                     pickup_area="Surulere", occupation="Backend Engineer", verified=True,
                     mentor_tag="Ask me about breaking into backend engineering")
        bola = user(name="Bola Ahmed", email="bola@openseat.test", role="driver",
                    pickup_area="Lekki", occupation="UX Designer")
        emeka = user(name="Emeka Obi", email="emeka@openseat.test", role="driver",
                     pickup_area="Festac", occupation="Data Analyst", verified=True,
                     mentor_tag="Happy to review CVs on the way")
        funmi = user(name="Funmi Lawal", email="funmi@openseat.test", role="driver",
                     pickup_area="Gbagada", occupation="Accountant")
        segun = user(name="Segun Bakare", email="segun@openseat.test", role="driver",
                     pickup_area="Ajah", occupation="Teacher")

        # ---- rides ----
        def ride(driver, event, area, departs_at, seats, cost):
            db.session.add(Ride(driver=driver, event=event, pickup_area=area, departs_at=departs_at,
                                seats_total=seats, cost_per_seat=cost, direction="to_event",
                                status="scheduled"))

        ride(kemi, tech_fest, "Ikorodu", lagos(7, 8), 3, 2500)          # medium, the demo ride
        ride(chidi, tech_fest, "Surulere", lagos(7, 9), 2, 1500)        # short
        ride(bola, tech_fest, "Lekki", lagos(7, 8, 30), 3, 2000)        # medium
        ride(emeka, career_fair, "Festac", lagos(10, 7, 30), 3, 2500)   # medium
        ride(funmi, bootcamp, "Gbagada", lagos(5, 8), 2, 1000)          # short
        ride(funmi, exam, "Gbagada", lagos(12, 7), 3, 1200)             # short
        ride(segun, outreach, "Ajah", lagos(14, 10), 4, 1000)           # short

        # ---- sponsorship: 20 seats at N2,500 on Lagos Tech Fest ----
        db.session.add(Sponsorship(sponsor=sponsor, event=tech_fest, seats_funded=20,
                                   cap_per_seat=2500, amount_naira=20 * 2500))
        db.session.commit()


if __name__ == "__main__":
    from app import create_app

    from models import Booking, Checkin, Message
    from routes.common import event_sponsored_seats_left

    app = create_app()
    seed(app)
    with app.app_context():
        fest = Event.query.filter_by(title="Lagos Tech Fest").one()
        print(f"Database reset. Lagos Tech Fest: {event_sponsored_seats_left(fest)} sponsored seats left; "
              f"bookings {Booking.query.count()}, messages {Message.query.count()}, "
              f"check-ins {Checkin.query.count()}.")
    print("Demo logins (password demo1234):")
    print("  rider   tolu@openseat.test")
    print("  driver  kemi@openseat.test")
    print("  sponsor sponsor@openseat.test")
    print("  ineligible rider  ade@openseat.test")
