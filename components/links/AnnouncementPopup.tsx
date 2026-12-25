"use client";

import { useEffect, useRef } from "react";
import { ANNOUNCEMENT } from "@/lib/announcement";
import { btnPrimary } from "@/lib/ui";

const KEY = "crobar_popup";
/** For browsers that block storage: at least never twice in one page load. */
let shown = false;

/** True the first time only. */
function firstTime(id: string): boolean {
  if (shown) return false;
  shown = true;
  try {
    if (localStorage.getItem(KEY) === id) return false;
    localStorage.setItem(KEY, id);
  } catch {
    // Storage blocked: show it.
  }
  return true;
}

/** Native <dialog> + showModal(): focus trap, Esc to close, page behind made inert. */
export function AnnouncementPopup() {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (ANNOUNCEMENT && firstTime(ANNOUNCEMENT.id)) ref.current?.showModal();
  }, []);

  if (!ANNOUNCEMENT) return null;
  const { title, lead, body, button } = ANNOUNCEMENT;
  return (
    <dialog
      ref={ref}
      aria-labelledby="popup-title"
      aria-describedby="popup-body"
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="m-auto w-[calc(100%-40px)] max-w-[380px] rounded-panel bg-turf p-0 text-cream backdrop:bg-pitch-deep/85"
    >
      {/* The pitch-side review screen */}
      <div className="bg-pitch-deep px-5 py-7">
        <h2 id="popup-title" className="border-[3px] border-gold px-3 py-6 text-center font-display text-hero font-black uppercase">
          {title}
        </h2>
      </div>
      <div className="px-5 pb-5 pt-5">
        <div id="popup-body">
          <p className="font-display text-h2 font-extrabold text-gold">{lead}</p>
          <p className="mt-2 text-body-l text-cream/90">{body}</p>
        </div>
        <button type="button" autoFocus onClick={() => ref.current?.close()} className={`${btnPrimary} mt-6`}>
          {button}
        </button>
      </div>
    </dialog>
  );
}
