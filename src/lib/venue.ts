import venueJson from "@/data/venue.json";
import navJson from "@/data/navgrid.json";
import type { Venue, NavGrid } from "./types";

/** Static venue geometry generated from the organiser's floor plan (scripts/build_data.py). */
export const venue = venueJson as unknown as Venue;
export const navGrid = navJson as NavGrid;

export const KIND_LABEL: Record<string, string> = {
  washroom: "Washroom",
  food: "Food & Drinks",
  registration: "Registration",
  zone: "Zone",
  service: "Service",
  storage: "Storage",
  office: "Office",
  entry: "Entry / Exit",
  exit: "Exit",
};
