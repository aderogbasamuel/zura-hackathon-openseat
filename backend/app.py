import os
from datetime import timedelta

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy import event as sa_event
from werkzeug.exceptions import HTTPException

from models import db
from routes import blueprints
from routes.common import ApiError

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def _enable_sqlite_immediate_transactions(engine):
    """pysqlite workaround: let SQLAlchemy control BEGIN, and make it BEGIN IMMEDIATE so a
    transaction takes the write lock up front (PRD §4.2: no two riders get the last seat)."""

    @sa_event.listens_for(engine, "connect")
    def _on_connect(dbapi_conn, _record):
        dbapi_conn.isolation_level = None
        dbapi_conn.execute("PRAGMA foreign_keys = ON")

    @sa_event.listens_for(engine, "begin")
    def _on_begin(conn):
        conn.exec_driver_sql("BEGIN IMMEDIATE")


def database_url():
    """DATABASE_URL from the environment, else the local SQLite file."""
    url = os.environ.get("DATABASE_URL") or "sqlite:///" + os.path.join(BASE_DIR, "openseat.db")
    # Render/Heroku hand out postgres://, which SQLAlchemy 2 rejects; it needs postgresql://.
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    return url


def frontend_origins():
    """FRONTEND_ORIGIN is comma-separated, e.g. "https://openseat.vercel.app,http://localhost:3000"."""
    raw = os.environ.get("FRONTEND_ORIGIN") or "http://localhost:3000"
    # Browsers send Origin without a trailing slash, so strip any that were pasted in.
    return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]


def create_app(config=None):
    """App factory. Gunicorn: gunicorn "app:create_app()" --bind 0.0.0.0:$PORT"""
    app = Flask(__name__)
    app.config.update(
        SQLALCHEMY_DATABASE_URI=database_url(),
        JWT_SECRET_KEY=os.environ.get(
            "JWT_SECRET_KEY", "dev-only-openseat-secret-change-me-in-production-0123456789"
        ),
        JWT_ACCESS_TOKEN_EXPIRES=timedelta(days=7),
        MAX_CONTENT_LENGTH=5 * 1024 * 1024,
    )
    if config:
        app.config.update(config)

    CORS(app, resources={r"/api/*": {"origins": frontend_origins()}})
    db.init_app(app)

    jwt = JWTManager(app)

    @jwt.unauthorized_loader
    def _missing_token(_reason):
        return jsonify(error="Please log in to continue"), 401

    @jwt.invalid_token_loader
    def _invalid_token(_reason):
        return jsonify(error="Your session is invalid. Please log in again."), 401

    @jwt.expired_token_loader
    def _expired_token(_header, _payload):
        return jsonify(error="Your session has expired. Please log in again."), 401

    @app.errorhandler(ApiError)
    def _api_error(e):
        return jsonify(error=e.message), e.status

    @app.errorhandler(HTTPException)
    def _http_error(e):
        if e.code == 413:
            return jsonify(error="File is larger than 5 MB"), 413
        return jsonify(error=e.description), e.code

    @app.errorhandler(Exception)
    def _unexpected(e):
        app.logger.exception("Unhandled error")
        return jsonify(error="Something went wrong. Please try again."), 500

    for bp in blueprints:
        app.register_blueprint(bp)

    with app.app_context():
        if db.engine.dialect.name == "sqlite":
            _enable_sqlite_immediate_transactions(db.engine)
        db.create_all()

    return app


if __name__ == "__main__":
    create_app().run(debug=True, port=5000)
