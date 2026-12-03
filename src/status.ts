// How each status is explained to someone who does not work in IT.

import type { Project, StatusKey } from "./data";

export interface StatusInfo {
  label: string; // short badge text
  heading: string; // group heading on the home page
  plain: string; // one line in plain words
  tone: StatusKey | "other";
}

const INFO: Record<StatusKey, StatusInfo> = {
  released: {
    label: "Available now",
    heading: "Ready to use today",
    plain: "Released. You can download or use it now.",
    tone: "released",
  },
  beta: {
    label: "Beta",
    heading: "In beta",
    plain: "Usable today, but still being tested and may change.",
    tone: "beta",
  },
  in_development: {
    label: "In development",
    heading: "Coming soon",
    plain: "Being built. Not available to use yet.",
    tone: "in_development",
  },
  archived: {
    label: "Archived",
    heading: "Archived",
    plain: "No longer developed. Kept for reference.",
    tone: "archived",
  },
};

export function statusInfo(p: Pick<Project, "status" | "statusKey">): StatusInfo {
  if (p.statusKey) return INFO[p.statusKey];
  // The brief: any other status value is shown as given.
  return { label: p.status, heading: "Other", plain: `Status: ${p.status}`, tone: "other" };
}

export function groupInfo(key: StatusKey | "other"): Pick<StatusInfo, "heading" | "plain" | "tone"> {
  if (key === "other") {
    return { heading: "Other status", plain: "Projects with a status of their own.", tone: "other" };
  }
  return INFO[key];
}

/** Can a visitor use this project today? Released and beta: yes. */
export function usableToday(p: Pick<Project, "statusKey">): boolean {
  return p.statusKey === "released" || p.statusKey === "beta";
}
