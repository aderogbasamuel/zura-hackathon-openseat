import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app  # noqa: E402
from models import Event, Ride, User  # noqa: E402
from seed import PASSWORD, seed  # noqa: E402


@pytest.fixture
def app(tmp_path):
    app = create_app({"TESTING": True,
                      "SQLALCHEMY_DATABASE_URI": f"sqlite:///{tmp_path / 'test.db'}"})
    seed(app)
    yield app


@pytest.fixture
def client(app):
    return app.test_client()


def auth(client, email, password=PASSWORD):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.get_json()
    return {"Authorization": f"Bearer {res.get_json()['token']}"}


def signup_rider(client, name, email):
    res = client.post("/api/auth/signup",
                      json={"name": name, "email": email, "password": "secret123", "role": "rider"})
    assert res.status_code == 201, res.get_json()
    return {"Authorization": f"Bearer {res.get_json()['token']}"}


def ride_id_for(app, driver_email, event_title):
    with app.app_context():
        driver = User.query.filter_by(email=driver_email).one()
        event = Event.query.filter_by(title=event_title).one()
        return Ride.query.filter_by(driver_id=driver.id, event_id=event.id).one().id


def event_id_for(app, title):
    with app.app_context():
        return Event.query.filter_by(title=title).one().id
