export type StallStatus = "available" | "booked" | "blocked";

export interface Sector {
  slug: string;
  name: string;
  color: string;
}

export interface Exhibitor {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  products: string[];
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  sectors: string[];
}

export interface Stall {
  id: string;
  numbers: string[];
  hall: number;
  x: number;
  y: number;
  w: number;
  h: number;
  size: string;
  area: number;
  status: StallStatus;
  premium: boolean;
  highlight: boolean;
  exhibitorId: string | null;
}

export type Box = [number, number, number, number];

export interface Amenity {
  id: string;
  kind: "washroom" | "food" | "registration" | "zone" | "service" | "storage" | "office";
  name: string;
  box: Box;
}

export interface Gate {
  id: string;
  kind: "entry" | "exit";
  name: string;
  x: number;
  y: number;
}

export interface Hall {
  id: number;
  name: string;
  box: Box;
  label: [number, number];
}

export interface EventInfo {
  name: string;
  subtitle: string;
  dates: string;
  startDate: string;
  endDate: string;
  venue: string;
  halls: string;
  organiser: string;
  supportedBy: string;
  sponsors: string[];
}

export interface Venue {
  event: EventInfo;
  bounds: Box;
  regions: Record<string, Box>;
  halls: Hall[];
  amenities: Amenity[];
  gates: Gate[];
  start: { name: string; x: number; y: number };
  walls: [number, number, number, number][];
}

export interface NavGrid {
  cell: number;
  x0: number;
  y0: number;
  cols: number;
  rows: number;
  rle: number[];
}

export interface ExpoData {
  stalls: Stall[];
  exhibitors: Exhibitor[];
  sectors: Sector[];
  source: "supabase" | "seed";
}

/** A place a route can start from or go to. */
export type Place =
  | { type: "stall"; id: string }
  | { type: "amenity"; id: string }
  | { type: "gate"; id: string }
  | { type: "point"; x: number; y: number; label?: string }
  | { type: "start" };

export type Point = { x: number; y: number };
