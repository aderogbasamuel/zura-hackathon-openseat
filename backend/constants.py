"""Domain constants (PRD §4.1). Served to the frontend by GET /api/meta."""

ROLES = ("rider", "driver", "sponsor")
CATEGORIES = ("tech", "careers", "training", "exam", "outreach")

ZONES = ("central", "island", "outer")
AREAS = {
    "Yaba": "central",
    "Surulere": "central",
    "Ikeja": "central",
    "Maryland": "central",
    "Gbagada": "central",
    "Oshodi": "central",
    "Victoria Island": "island",
    "Lekki": "island",
    "Ajah": "island",
    "Ikorodu": "outer",
    "Festac": "outer",
}

# Max cost per seat for each distance band, in whole naira.
BANDS = {"short": 1500, "medium": 2500, "long": 3500}
MIN_COST_PER_SEAT = 500

SPONSOR_CAPS = (1500, 2500, 3500)
MAX_SPONSORED_SEATS = 200
MAX_SEATS_PER_RIDE = 4

DIRECTIONS = ("to_event", "return")
STATUSES = ("scheduled", "in_progress", "completed")
NEXT_STATUS = {"scheduled": "in_progress", "in_progress": "completed"}
SEAT_TYPES = ("paid", "sponsored")

INELIGIBLE_MESSAGE = (
    "Sponsored seats are for students and jobseekers with an uploaded ID. "
    "Update your profile."
)


def band_for(pickup_area, event_area):
    """Distance band from the pickup zone to the event zone (PRD §4.1)."""
    a, b = AREAS[pickup_area], AREAS[event_area]
    if a == b:
        return "short"
    if "central" in (a, b):
        return "medium"
    return "long"  # island <-> outer
