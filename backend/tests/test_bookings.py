"""FR-6 / FR-7 booking rules (PRD §4.2)."""
from conftest import auth, event_id_for, ride_id_for, signup_rider


def book(client, ride_id, headers, seat_type="paid"):
    return client.post(f"/api/rides/{ride_id}/bookings", json={"seat_type": seat_type},
                       headers=headers)


def test_overbooking_is_rejected(app, client):
    ride_id = ride_id_for(app, "kemi@openseat.test", "Lagos Tech Fest")  # 3 seats
    riders = [signup_rider(client, f"Rider {i}", f"rider{i}@example.com") for i in range(4)]

    for headers in riders[:3]:
        assert book(client, ride_id, headers).status_code == 201

    res = book(client, ride_id, riders[3])
    assert res.status_code == 409
    assert res.get_json() == {"error": "This ride is full"}


def test_double_booking_same_event_and_direction_is_rejected(app, client):
    tolu = auth(client, "tolu@openseat.test")
    kemi_ride = ride_id_for(app, "kemi@openseat.test", "Lagos Tech Fest")
    chidi_ride = ride_id_for(app, "chidi@openseat.test", "Lagos Tech Fest")

    assert book(client, kemi_ride, tolu).status_code == 201
    res = book(client, chidi_ride, tolu)
    assert res.status_code == 409
    assert "already have a seat" in res.get_json()["error"]


def test_sponsored_claim_drops_pool_by_exactly_one(app, client):
    event_id = event_id_for(app, "Lagos Tech Fest")
    ride_id = ride_id_for(app, "kemi@openseat.test", "Lagos Tech Fest")
    tolu = auth(client, "tolu@openseat.test")

    before = client.get(f"/api/events/{event_id}").get_json()["event"]["sponsored_seats_left"]
    assert before == 20

    res = book(client, ride_id, tolu, seat_type="sponsored")
    assert res.status_code == 201
    booking = res.get_json()["booking"]
    assert booking["seat_type"] == "sponsored"
    assert booking["sponsorship_id"] is not None
    assert booking["amount_naira"] == 2500

    after = client.get(f"/api/events/{event_id}").get_json()["event"]["sponsored_seats_left"]
    assert after == before - 1
