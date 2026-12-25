"use client";

import { useState } from "react";
import type { PickerTeam } from "@/components/jersey/types";
import { Logo } from "@/components/Logo";
import { MatchesTab } from "./MatchesTab";
import { MembersTab } from "./MembersTab";
import { NightsTab } from "./NightsTab";
import { StaffTab } from "./StaffTab";
import { VisitsTab } from "./VisitsTab";

const TABS = ["Members", "Visits", "Matches", "Nights", "Staff"] as const;
type Tab = (typeof TABS)[number];

/** Every signed-in staff member sees everything. More tabs arrive with emails and the draw. */
export function AdminApp({ staffName, teams }: { staffName: string; teams: PickerTeam[] }) {
  const [tab, setTab] = useState<Tab>("Members");
  // A tab loads when first opened, then stays mounted so its filters are still there on return.
  const [opened, setOpened] = useState<Tab[]>(["Members"]);
  const open = (t: Tab) => {
    setTab(t);
    setOpened((o) => (o.includes(t) ? o : [...o, t]));
  };
  const signOut = async () => {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => undefined);
    window.location.assign("/admin/login");
  };
  const panel = (t: Tab, content: React.ReactNode) => (opened.includes(t) ? <div hidden={tab !== t}>{content}</div> : null);

  return (
    <div className="admin min-h-dvh bg-white text-pitch md:flex">
      <header className="on-dark bg-pitch text-cream md:sticky md:top-0 md:flex md:h-dvh md:w-[220px] md:shrink-0 md:flex-col md:py-6">
        <div className="hidden px-5 md:block">
          <Logo height={96} />
        </div>
        <nav aria-label="Staff pages" className="flex flex-wrap gap-1 px-3 pt-3 md:mt-8 md:flex-col md:pt-0">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => open(t)}
              aria-current={tab === t ? "page" : undefined}
              className={`h-11 rounded-panel px-4 text-left text-body font-medium ${tab === t ? "bg-gold text-pitch" : "text-cream hover:bg-turf"}`}
            >
              {t}
            </button>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-3 px-5 py-2 text-small text-sage md:mt-auto md:block md:py-0">
          <span className="block truncate">{staffName}</span>
          <button type="button" onClick={signOut} className="h-11 shrink-0 font-medium text-cream underline decoration-line underline-offset-4 hover:decoration-gold">
            Sign out
          </button>
        </div>
      </header>
      <main className="min-w-0 flex-1 px-4 pb-16 pt-6 md:px-8 md:pt-8">
        {panel("Members", <MembersTab teams={teams} />)}
        {panel("Visits", <VisitsTab />)}
        {panel("Matches", <MatchesTab teamNames={teams.map((t) => t.name)} />)}
        {panel("Nights", <NightsTab />)}
        {panel("Staff", <StaffTab />)}
      </main>
    </div>
  );
}
