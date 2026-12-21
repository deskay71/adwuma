export { STATUS_LABELS, JOB_TYPE_LABELS } from "./types";
import type { ApplicationStatus, JobType } from "./types";

export const GHANA_CITIES = [
  "Accra",
  "Kumasi",
  "Tema",
  "Tamale",
  "Sekondi-Takoradi",
  "Cape Coast",
  "Koforidua",
  "Sunyani",
  "Ho",
  "Wa",
  "Bolgatanga",
  "Winneba",
];

export const REMOTE_KEYWORDS = ["remote", "work from home", "wfh", "distributed", "anywhere", "telecommute"];

export const ON_SITE_KEYWORDS = [
  "on-site",
  "on site",
  "in-office",
  "in office",
  "hybrid",
  "accra",
  "kumasi",
  "tema",
  "ghana",
];

export const DEFAULT_JOB_TYPE = "remote";

export const DAILY_CAP_OPTIONS = [5, 10, 15, 20, 30];

export const FOLLOW_UP_DAYS = 5;

export const STATUS_ORDER = [
  "draft",
  "sent",
  "replied",
  "interview",
  "offer",
  "rejected",
  "archived",
] as const;

export const STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 ring-slate-200",
  sent: "bg-sky-50 text-sky-700 ring-sky-200",
  replied: "bg-violet-50 text-violet-700 ring-violet-200",
  interview: "bg-amber-50 text-amber-800 ring-amber-200",
  offer: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rejected: "bg-rose-50 text-rose-700 ring-rose-200",
  archived: "bg-slate-50 text-slate-500 ring-slate-200",
};

export const SOURCE_STYLES: Record<string, string> = {
  remotive: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  remoteok: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  himalayas: "bg-sky-50 text-sky-700 ring-sky-200",
  jobicy: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200",
  jsearch: "bg-amber-50 text-amber-800 ring-amber-200",
  "adwuma-board": "bg-lime-50 text-lime-800 ring-lime-200",
  manual: "bg-slate-100 text-slate-700 ring-slate-200",
};

export const SOURCE_LABELS: Record<string, string> = {
  remotive: "Remotive",
  remoteok: "RemoteOK",
  himalayas: "Himalayas",
  jobicy: "Jobicy",
  jsearch: "JSearch",
  "adwuma-board": "Sample board",
  manual: "Manual",
};
