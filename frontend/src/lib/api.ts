// Thin fetch wrapper. All business logic lives in Flask; this only moves JSON.

// Set in frontend/.env.local locally and in the Vercel project settings in production.
// NEXT_PUBLIC_* values are baked in at build time, so redeploy after changing it.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
const TOKEN_KEY = "openseat_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage unavailable (private mode): the session just won't persist
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  if (!API_URL) {
    throw new ApiError("The app isn't configured: NEXT_PUBLIC_API_URL is not set.", 0);
  }
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError("Can't reach the OpenSeat server. Is the backend running?", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Something went wrong";
}

// ---------- API types (mirror backend/routes/common.py serializers) ----------

export type Role = "rider" | "driver" | "sponsor";
export type RideStatus = "scheduled" | "in_progress" | "completed";

export interface ProfileCard {
  id: number;
  name: string;
  role: Role;
  pickup_area: string | null;
  occupation: string | null;
  bio: string | null;
  photo_url: string | null;
  verified: boolean;
  mentor_tag: string | null;
}

export interface User extends ProfileCard {
  email: string;
  is_student: boolean;
  is_jobseeker: boolean;
  id_doc_uploaded: boolean;
  eligible_for_sponsored: boolean;
}

export interface Event {
  id: number;
  title: string;
  venue: string;
  area: string;
  zone: string;
  starts_at: string;
  category: string;
  organizer_name: string;
  description: string | null;
  image_url: string | null;
  sponsored_seats_left: number;
  max_sponsored_cap?: number | null;
}

export interface Booking {
  id: number;
  ride_id: number;
  event_id: number;
  direction: string;
  seat_type: "paid" | "sponsored";
  amount_naira: number;
  sponsorship_id: number | null;
}

export interface Checkin {
  id: number;
  rating: number;
  attended: boolean;
  useful_connection: boolean;
}

export interface Seat {
  kind: "driver" | "paid" | "sponsored" | "open";
  initial: string | null;
}

export interface Ride {
  seats: Seat[];
  id: number;
  event_id: number;
  pickup_area: string;
  departs_at: string;
  seats_total: number;
  seats_left: number;
  cost_per_seat: number;
  band: string;
  band_cap: number;
  direction: string;
  status: RideStatus;
  mentor_tag: string | null;
  driver: ProfileCard;
  sponsored_claimable: boolean;
  is_my_ride: boolean;
  my_booking: Booking | null;
}

export interface RideDetail extends Ride {
  event: Event;
  riders: ProfileCard[];
  my_checkin: Checkin | null;
  can_check_in: boolean;
  next_status: RideStatus | null;
}

export interface MyRide extends Ride {
  event: Event;
  my_role: "driver" | "rider";
  my_checkin: Checkin | null;
  can_check_in: boolean;
}

export interface Message {
  id: number;
  user_id: number | null;
  user_name: string | null;
  body: string;
  is_system: boolean;
  created_at: string;
}

export interface Meta {
  areas: { name: string; zone: string }[];
  bands: { name: string; cap: number }[];
  min_cost_per_seat: number;
  max_seats_per_ride: number;
  sponsor_caps: number[];
  max_sponsored_seats: number;
}

export interface ImpactMetrics {
  seats_funded: number;
  seats_claimed: number;
  seats_used: number;
  utilisation_pct: number;
  riders_reached: number;
  naira_covered: number;
  attendance_rate_pct: number;
  connections_made: number;
  average_rating: number | null;
  amount_funded_naira: number;
}

export interface Impact {
  totals: ImpactMetrics;
  per_event: (ImpactMetrics & { event: { id: number; title: string; starts_at: string } })[];
}
