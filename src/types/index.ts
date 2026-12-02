export type Role = "attendee" | "organizer";

export const USER_ROLE = {
  attendee: "attendee",
  
  organizer: "organizer",
} as const;

export const ROLES: readonly Role[] = Object.values(USER_ROLE);