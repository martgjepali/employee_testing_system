import type { ReactNode } from "react";
import type { Language, LocalText, Result, Status } from "./assessment-data";

const paths = {
  mark: "M3 19V5l9-3 9 3v14l-9 3-9-3Zm0-14 9 3 9-3M12 8v14m-5-9 2 1m6 1 3-1",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  calendar: "M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 5h18M8 2v4m8-4v4m-8 8h2m4 0h2m-8 4h2",
  book: "M5 3h13a2 2 0 0 1 2 2v15H6a3 3 0 0 1 0-6h14M5 3a2 2 0 0 0-2 2v12m6-9h6m-6 3h4",
  chart: "M3 3v18h18M8 16v-4m5 4V8m5 8V5",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-6-8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5-4a4 4 0 0 1 0 8",
  plus: "M12 5v14M5 12h14",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M20 12H5m6-6-6 6 6 6",
  chevron: "m9 18 6-6-6-6",
  down: "m6 9 6 6 6-6",
  trend: "m3 17 6-6 4 4 7-8m-5 0h5v5",
  target: "M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0Zm-5 0a5 5 0 1 0-10 0 5 5 0 0 0 10 0Zm-5 0h.01",
  check: "m5 12 4 4L19 6",
  clock: "M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0ZM12 6v6l4 2",
  globe: "M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0ZM2 12h20M12 2a16 16 0 0 1 0 20m0-20a16 16 0 0 0 0 20",
  search: "M17 11a6 6 0 1 0-12 0 6 6 0 0 0 12 0Zm-2 5 5 5",
  edit: "m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4",
  close: "m6 6 12 12M18 6 6 18",
  menu: "M4 6h16M4 12h16M4 18h16",
  lock: "M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm2 0V7a4 4 0 0 1 8 0v3",
  clipboard: "M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3m-6-2h6v5H9zM8 12h8m-8 4h6",
} as const;

export type IconName = keyof typeof paths;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export function translator(language: Language) {
  return (english: string, italian: string) => language === "en" ? english : italian;
}

export type Translate = ReturnType<typeof translator>;
export function local(value: LocalText, t: Translate) {
  return t(value[0], value[1]);
}

export const statusLabels: Record<Status, LocalText> = {
  draft: ["Draft", "Bozza"],
  open: ["Open", "Aperta"],
  closed: ["Closed", "Chiusa"],
};

export function StatusLabel({ status, t }: { status: Status; t: Translate }) {
  return <span className={`status status-${status}`}><i />{local(statusLabels[status], t)}</span>;
}

export function dateLabel(date: string, language: Language, compact = false) {
  const value = date.length === 10 ? `${date}T12:00:00` : date;
  return new Intl.DateTimeFormat(language === "it" ? "it-IT" : "en-GB", {
    day: "numeric", month: "short", year: compact ? undefined : "numeric",
  }).format(new Date(value));
}

export function dateTimeLabel(date: string, language: Language) {
  return new Intl.DateTimeFormat(language === "it" ? "it-IT" : "en-GB", {
    dateStyle: "medium", timeStyle: "short",
  }).format(new Date(date));
}

export function percentage(result: Result) {
  return result.total ? Math.round(result.score / result.total * 100) : 0;
}

export function initials(name: string) {
  return name.split(" ").slice(0, 2).map((part) => part[0]).join("");
}

export function Heading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty"><Icon name="clipboard" size={25} /><p>{children}</p></div>;
}

export function Back({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button className="text-button back-button" onClick={onClick}><Icon name="back" size={17} />{children}</button>;
}
