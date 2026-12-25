"use client";

import { useEffect, useRef, useState } from "react";
import type { GalleryPhoto } from "@/lib/gallery";

/**
 * "Photos" pill in the hero's top-right corner. Opens a full-screen viewer: one photo per screen,
 * swipe sideways (scroll-snap), counter, arrows on larger screens.
 * Native <dialog> + showModal(): focus trap, Esc to close, background made inert, focus returns.
 */
export function PhotosButton({ photos }: { photos: GalleryPhoto[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const onClose = () => setOpen(false);
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  // Lock page scroll while open.
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  if (photos.length === 0) return null;

  const show = () => {
    setOpen(true);
    setIndex(0);
    dialogRef.current?.showModal();
    trackRef.current?.scrollTo({ left: 0 });
  };

  const go = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.max(0, Math.min(photos.length - 1, i));
    track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
  };

  const onScroll = () => {
    const track = trackRef.current;
    if (track) setIndex(Math.round(track.scrollLeft / track.clientWidth));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") go(index + 1);
    if (e.key === "ArrowLeft") go(index - 1);
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        className="press inline-flex h-11 items-center gap-2 rounded-full border border-line bg-pitch-deep/80 px-4 text-small font-medium text-cream hover:border-gold"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D9A441" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="1" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="m21 16-5-5-8 8" />
        </svg>
        Photos
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Photos of Crobar"
        onKeyDown={onKeyDown}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-pitch-deep p-0 text-cream backdrop:bg-pitch-deep"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 py-3">
            <p className="font-display text-[22px] font-extrabold tabular-nums" aria-live="polite">
              {index + 1} <span className="text-sage">/ {photos.length}</span>
            </p>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="press inline-flex h-12 items-center gap-2 rounded-full px-4 text-body font-medium text-cream hover:text-gold"
              autoFocus
            >
              Close
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
                <path d="M5 5l10 10M15 5 5 15" />
              </svg>
            </button>
          </div>

          <div
            ref={trackRef}
            onScroll={onScroll}
            className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {photos.map((p, i) => (
              <figure key={p.src} className="flex h-full w-full shrink-0 snap-center flex-col items-center justify-center px-0 md:px-16">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.src}
                  alt={p.alt}
                  width={p.width}
                  height={p.height}
                  loading={open && Math.abs(i - index) <= 1 ? "eager" : "lazy"}
                  decoding="async"
                  className="min-h-0 w-full rounded-panel object-contain"
                />
                {/* The same words as the alt text, so screen readers skip this copy. */}
                <figcaption aria-hidden="true" className="max-w-form shrink-0 px-5 pt-4 text-center text-body text-cream">
                  {p.alt}
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="flex items-center justify-center gap-6 px-5 pb-6 pt-4">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous photo"
              className="press grid h-12 w-12 place-items-center rounded-full border border-line text-cream hover:border-gold disabled:opacity-30"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12.5 4.5 7 10l5.5 5.5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === photos.length - 1}
              aria-label="Next photo"
              className="press grid h-12 w-12 place-items-center rounded-full border border-line text-cream hover:border-gold disabled:opacity-30"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
              </svg>
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
