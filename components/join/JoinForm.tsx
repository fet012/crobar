"use client";

import Link from "next/link";
import { ScoreboardStrip } from "@/components/links/ScoreboardStrip";
import { useRef, useState } from "react";
import { Jersey } from "@/components/jersey/Jersey";
import { WifiPanel } from "@/components/WifiPanel";
import { TeamPicker } from "@/components/jersey/TeamPicker";
import { HOUSE_SHIRT, type PickerTeam } from "@/components/jersey/types";
import { readDeviceToken, saveDeviceToken } from "@/lib/device";
import {
  cleanShirtName,
  fieldErrors,
  firstNameOf,
  JOIN_SERVER_ERROR,
  NOT_SHIRT_LEGAL,
  joinSchema,
  type JoinErrorResponse,
  type JoinField,
  type JoinResponse,
} from "@/lib/join";
import { formatLongDay } from "@/lib/lagos";
import { DEFAULT_COUNTRY } from "@/lib/phone";
import { btnPrimary, textLink } from "@/lib/ui";

type Values = {
  fullName: string;
  email: string;
  phoneCountry: string;
  phone: string;
  teamSlug: string;
  shirtName: string;
  shirtNumber: string;
  age18: boolean;
  marketing: boolean;
};

const EMPTY: Values = {
  fullName: "",
  email: "",
  phoneCountry: DEFAULT_COUNTRY,
  phone: "",
  teamSlug: "",
  shirtName: "",
  shirtNumber: "",
  age18: false,
  marketing: false,
};

/** Visual order, so focus goes to the first invalid field. */
const ORDER: JoinField[] = ["fullName", "email", "phone", "teamSlug", "shirtName", "shirtNumber", "age18", "marketing"];
const FIELD_ID: Record<JoinField, string> = {
  fullName: "j-name",
  email: "j-email",
  phoneCountry: "j-cc",
  phone: "j-phone",
  teamSlug: "j-team",
  shirtName: "j-shirt",
  shirtNumber: "j-number",
  age18: "j-age",
  marketing: "j-marketing",
};

const input =
  "h-14 w-full rounded-panel bg-turf px-4 text-body text-cream placeholder:text-sage/70 outline-none transition-colors";
// Errors keep their flag border while focused; otherwise focus turns the border gold.
const inputBorder = (err?: string) =>
  err ? "border-2 border-flag" : "border border-line hover:border-sage focus:border-gold";

export type CountryOption = { code: string; name: string; dial: string };

export function JoinForm({
  teams,
  drawOpen,
  from,
  countries,
}: {
  teams: PickerTeam[];
  drawOpen: boolean;
  from: "qr" | "home";
  countries: CountryOption[];
}) {
  /** The normal link: match-day alerts only. No jersey, code or Wi-Fi, which are for guests at Crobar. */
  const alertsOnly = from === "home";
  const [v, setV] = useState<Values>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<JoinField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<null | (JoinResponse & { team: PickerTeam })>(null);
  // Messages from the server, each shown until that field is edited.
  const [serverErrors, setServerErrors] = useState<Partial<Record<JoinField, string>>>({});
  /** They just typed something a shirt can't carry. It's removed, and this says why. */
  const [badLetter, setBadLetter] = useState(false);
  const [focused, setFocused] = useState(false);
  const [settleKey, setSettleKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const team = teams.find((t) => t.slug === v.teamSlug);
  const colors = team?.colors ?? HOUSE_SHIRT;

  const describe = (vals: Values) => {
    const t = teams.find((x) => x.slug === vals.teamSlug);
    const shirt = t ? `${t.name} shirt` : "Crobar house shirt";
    const name = vals.shirtName ? vals.shirtName : "no nickname yet";
    return `Preview: ${shirt} with ${name} and number ${vals.shirtNumber || "12"} on the back`;
  };
  // Updated on blur and on team change, not on every keystroke (brief §3.3).
  const [jerseyLabel, setJerseyLabel] = useState(() => describe(EMPTY));

  const data = { ...v, from, ...(alertsOnly ? { shirtName: undefined, shirtNumber: undefined } : {}) };
  const parsed = joinSchema.safeParse(data);
  const errors = parsed.success ? {} : fieldErrors(parsed.error);
  const show = (f: JoinField) => (submitted || touched[f] ? (errors[f] ?? serverErrors[f]) : undefined);

  const nicknameError = badLetter ? "Letters only, please." : show("shirtName");

  const clearServerError = (f: JoinField) => setServerErrors((p) => (p[f] ? { ...p, [f]: undefined } : p));
  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    clearServerError(k === "phoneCountry" ? "phone" : k);
  };
  const touch = (f: JoinField) => () => {
    setTouched((p) => ({ ...p, [f]: true }));
    setJerseyLabel(describe(v));
  };

  const onNameBlur = () => {
    touch("fullName")();
    // Pre-fill the shirt from the first name if the guest hasn't typed a nickname yet.
    if (!v.shirtName && v.fullName.trim()) {
      const nick = cleanShirtName(firstNameOf(v.fullName));
      if (nick) {
        const next = { ...v, shirtName: nick };
        setV(next);
        setJerseyLabel(describe(next));
      }
    }
  };

  const onTeam = (slug: string) => {
    const next = { ...v, teamSlug: slug };
    setV(next);
    clearServerError("teamSlug");
    setTouched((p) => ({ ...p, teamSlug: true }));
    setJerseyLabel(describe(next));
    setSettleKey((k) => k + 1);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setSubmitted(true);
    setFormError(null);
    if (!parsed.success) {
      const first = ORDER.find((f) => errors[f]);
      if (first) document.getElementById(FIELD_ID[first])?.focus();
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setFormError("You’re offline. Get on the Crobar Wi-Fi or mobile data and tap Join again.");
      return;
    }
    setBusy(true);
    setServerErrors({});
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, deviceToken: readDeviceToken() }),
      });
      if (res.ok) {
        const joined = (await res.json()) as JoinResponse;
        saveDeviceToken(joined.deviceToken);
        setDone({ ...joined, team: team! });
        window.scrollTo({ top: 0 });
        return;
      }
      const { error, fields } = (await res.json()) as JoinErrorResponse;
      const first = ORDER.find((f) => fields?.[f]);
      if (first) {
        setServerErrors(fields!);
        document.getElementById(FIELD_ID[first])?.focus();
      } else {
        failed(error);
      }
    } catch {
      failed(); // no connection, or the reply wasn't JSON
    } finally {
      setBusy(false);
    }
  };

  const failed = (message = JOIN_SERVER_ERROR) => {
    setFormError(message);
    window.scrollTo({ top: 0 });
  };

  const restart = () => {
    saveDeviceToken(null);
    setServerErrors({});
    setV(EMPTY);
    setTouched({});
    setBadLetter(false);
    setSubmitted(false);
    setDone(null);
    setJerseyLabel(describe(EMPTY));
    window.scrollTo({ top: 0 });
  };

  // Shrink the sticky jersey while any field has focus (the keyboard takes half the screen).
  const onFocusIn = (e: React.FocusEvent) => {
    const el = e.target as HTMLElement;
    setFocused(el.matches("input:not([type=checkbox]), select"));
  };
  const onFocusOut = (e: React.FocusEvent) => {
    if (!formRef.current?.contains(e.relatedTarget as Node)) setFocused(false);
  };

  const stage = (
    <div
      className={`sticky top-0 z-20 overflow-hidden bg-pitch-deep transition-[height] duration-200 ease-crobar ${
        focused && !done ? "h-[150px]" : "h-[260px]"
      }`}
    >
      {/* centre circle behind the shirt */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 400 260">
        <circle cx="200" cy="130" r="112" fill="none" stroke="#2D5641" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <line x1="-50" y1="130" x2="450" y2="130" stroke="#2D5641" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative flex h-full items-center justify-center py-3">
        <div key={`${settleKey}-${done ? "done" : "form"}`} className={`h-full ${done ? "animate-jersey-stamp" : settleKey ? "animate-jersey-settle" : ""}`}>
          <Jersey blank={alertsOnly} colors={colors} name={v.shirtName} number={v.shirtNumber} label={jerseyLabel} className="h-full w-auto" />
        </div>
      </div>
    </div>
  );

  if (done) {
    return (
      <>
        {stage}
        <div className="mx-auto max-w-form px-5 pb-16 pt-8">
          <h1 className="font-display text-h1 font-extrabold text-cream md:text-[50px]">
            {done.returning ? `Good to see you again, ${done.firstName}.` : `You’re in, ${done.firstName}.`}
          </h1>
          <p className="mt-4 text-body-l text-cream/90">
            {done.returning ? "You’re already in the squad. We’ve updated your " + (alertsOnly ? "team." : "shirt.") : "Welcome to the Crobar squad."}
            {done.welcomeEmail === "sent" ? (
              <span className="break-words"> Check your inbox: we’ve sent your welcome email to {v.email.trim()}.</span>
            ) : done.welcomeEmail === "failed" ? (
              " Your welcome email is running late. You’re signed up all the same."
            ) : null}
          </p>
          {done.code ? (
            <section aria-labelledby="code-title" className="mt-6 rounded-panel bg-turf px-5 py-4">
              <h2 id="code-title" className="text-body font-medium text-cream">
                Your Crobar code
              </h2>
              <p className="mt-1 font-display text-h1 font-extrabold tabular-nums text-gold [overflow-wrap:anywhere]">{done.code}</p>
              <p className="mt-1 text-body text-cream/90">Keep it safe. We’ll let you know about the jersey.</p>
            </section>
          ) : alertsOnly ? null : (
            <p className="mt-3 text-body text-sage">Forgotten your Crobar code? Ask any of our staff.</p>
          )}
          {done.draw ? (
            <p className="mt-3 text-body-l text-cream/90">
              You’re in the draw for a free customised jersey with your nickname on it. Winner announced{" "}
              {formatLongDay(new Date(done.draw.endsAt))}. Good luck!
            </p>
          ) : null}
          {done.matchdayEmails ? (
            <p className="mt-3 text-body text-sage">We’ll give you a shout when {done.team.shortName} play.</p>
          ) : done.preferencesPath ? (
            <p className="mt-3 text-body text-sage">
              Want a heads-up on match days?{" "}
              <a href={done.preferencesPath} className={textLink}>
                Turn on match-day emails
              </a>
            </p>
          ) : alertsOnly ? (
            <p className="mt-3 text-body text-cream/90">
              We couldn’t switch your emails on from here. Use the “Change team or emails” link in any email from us.
            </p>
          ) : null}

          {done.nextMatch ? (
            <div className="-mx-5 mt-8">
              <p className="mb-3 px-5 text-body text-cream/90">Next up for {done.team.shortName}</p>
              <ScoreboardStrip label="Next up" fixture={{ ...done.nextMatch, kickoffAt: new Date(done.nextMatch.kickoffAt) }} />
            </div>
          ) : null}

          {alertsOnly ? null : (
            <section aria-labelledby="wifi-title" className="mt-8 rounded-panel bg-turf px-5 py-4">
              <h2 id="wifi-title" className="font-display text-[22px] font-extrabold text-cream">
                Crobar Wi-Fi
              </h2>
              <WifiPanel wifi={done.wifi} />
            </section>
          )}

          <Link href="/whats-on" className={`${btnPrimary} mt-8`}>
            See what’s on
          </Link>
          <p className="mt-6 text-small text-sage">
            Signing up a friend?{" "}
            <button type="button" onClick={restart} className={textLink}>
              Start a new sign-up
            </button>
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      {stage}
      <form
        ref={formRef}
        noValidate
        onSubmit={onSubmit}
        onFocus={onFocusIn}
        onBlur={onFocusOut}
        className="mx-auto max-w-form px-5 pb-16 pt-8"
        aria-labelledby="join-title"
      >
        <h1 id="join-title" className="font-display text-h1 font-extrabold text-cream md:text-[50px]">
          {alertsOnly ? "Get match-day alerts." : "Join the Crobar squad."}
        </h1>
        <p className="mt-3 text-body-l text-cream/90">
          {alertsOnly ? "We’ll email you when your team plays, with the kick-off time in Lagos." : "Takes about a minute."}
        </p>

        {formError ? (
          <div role="alert" className="mt-6 border-l-4 border-flag bg-turf px-4 py-3 text-body text-cream">
            {formError}
          </div>
        ) : null}

        {/* 1. Details */}
        <section aria-labelledby="s-details" className="mt-10">
          <h2 id="s-details" className="font-display text-h2 font-extrabold text-cream">
            Your details
          </h2>

          <Field id={FIELD_ID.fullName} label="Full name" error={show("fullName")}>
            <input
              id={FIELD_ID.fullName}
              name="name"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={120}
              value={v.fullName}
              onChange={(e) => set("fullName", e.target.value)}
              onBlur={onNameBlur}
              aria-invalid={show("fullName") ? true : undefined}
              aria-describedby={show("fullName") ? `${FIELD_ID.fullName}-err` : undefined}
              className={`${input} ${inputBorder(show("fullName"))}`}
              placeholder="Ade Bello"
            />
          </Field>

          <Field id={FIELD_ID.email} label="Email" error={show("email")}>
            <input
              id={FIELD_ID.email}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={v.email}
              onChange={(e) => set("email", e.target.value)}
              onBlur={touch("email")}
              aria-invalid={show("email") ? true : undefined}
              aria-describedby={show("email") ? `${FIELD_ID.email}-err` : undefined}
              className={`${input} ${inputBorder(show("email"))}`}
              placeholder="ade@example.com"
            />
          </Field>

          <Field id={FIELD_ID.phone} label="Phone number" error={show("phone")}>
            <div className="flex gap-2">
              <select
                id={FIELD_ID.phoneCountry}
                aria-label="Country code"
                autoComplete="tel-country-code"
                value={v.phoneCountry}
                onChange={(e) => set("phoneCountry", e.target.value)}
                className={`${input.replace("w-full ", "")} ${inputBorder()} w-[118px] shrink-0 appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat !pl-3 pr-8`}
                style={{
                  backgroundImage:
                    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%23AEBFB2' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 7.5 5 5 5-5'/%3E%3C/svg%3E\")",
                }}
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code} title={c.name}>
                    {c.code} {c.dial}
                  </option>
                ))}
              </select>
              <input
                id={FIELD_ID.phone}
                name="tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                maxLength={32}
                value={v.phone}
                onChange={(e) => set("phone", e.target.value)}
                onBlur={touch("phone")}
                aria-invalid={show("phone") ? true : undefined}
                aria-describedby={show("phone") ? `${FIELD_ID.phone}-err` : undefined}
                className={`${input} ${inputBorder(show("phone"))} min-w-0 flex-1`}
                placeholder="0803 123 4567"
              />
            </div>
          </Field>
        </section>

        {/* 2. Team */}
        <section aria-labelledby="s-team" className="mt-10">
          <h2 id="s-team" className="font-display text-h2 font-extrabold text-cream">
            Who do you support?
          </h2>
          <div className="mt-4">
            <label htmlFor={FIELD_ID.teamSlug} className="sr-only">
              Your team
            </label>
            <TeamPicker
              teams={teams}
              value={v.teamSlug}
              onChange={onTeam}
              error={show("teamSlug")}
              buttonId={FIELD_ID.teamSlug}
              describedBy={show("teamSlug") ? `${FIELD_ID.teamSlug}-err` : undefined}
            />
            <FieldError id={`${FIELD_ID.teamSlug}-err`} error={show("teamSlug")} />
          </div>
        </section>

        {/* 3. The jersey prize, only at Crobar */}
        {alertsOnly ? null : (
        <section aria-labelledby="s-shirt" className="mt-10">
          <h2 id="s-shirt" className="font-display text-h2 font-extrabold text-cream">
            Stand a chance to win a free customised jersey
          </h2>
          <p className="mt-2 text-body text-sage">Put your nickname and number on it. Watch the shirt up top.</p>

          <div className="flex gap-3">
            <div className="min-w-0 flex-1">
              <Field id={FIELD_ID.shirtName} label="Nickname" error={nicknameError}>
                <input
                  id={FIELD_ID.shirtName}
                  name="nickname"
                  autoComplete="nickname"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  value={v.shirtName}
                  onChange={(e) => {
                    setBadLetter(NOT_SHIRT_LEGAL.test(e.target.value));
                    set("shirtName", cleanShirtName(e.target.value));
                  }}
                  onBlur={touch("shirtName")}
                  aria-invalid={nicknameError ? true : undefined}
                  aria-describedby={nicknameError ? `${FIELD_ID.shirtName}-err` : undefined}
                  className={`${input} ${inputBorder(nicknameError)} font-medium uppercase tracking-[0.04em]`}
                  placeholder="ADE"
                />
              </Field>
            </div>
            <div className="w-[104px] shrink-0">
              <Field id={FIELD_ID.shirtNumber} label="Number" help="0 to 99." error={show("shirtNumber")}>
                <input
                  id={FIELD_ID.shirtNumber}
                  name="shirt-number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  maxLength={2}
                  value={v.shirtNumber}
                  onChange={(e) => set("shirtNumber", e.target.value.replace(/\D/g, "").slice(0, 2))}
                  onBlur={touch("shirtNumber")}
                  aria-invalid={show("shirtNumber") ? true : undefined}
                  aria-describedby={`${FIELD_ID.shirtNumber}-help${show("shirtNumber") ? ` ${FIELD_ID.shirtNumber}-err` : ""}`}
                  className={`${input} ${inputBorder(show("shirtNumber"))} text-center font-display text-[24px] font-extrabold tabular-nums`}
                  placeholder="12"
                />
              </Field>
            </div>
          </div>
        </section>

        )}

        {/* 4. Small print — both unticked by default */}
        <section aria-label="Confirmations" className="mt-10 space-y-4">
          <Check
            id={FIELD_ID.age18}
            checked={v.age18}
            onChange={(c) => {
              set("age18", c);
              setTouched((p) => ({ ...p, age18: true }));
            }}
            error={show("age18")}
          >
            I’m 18 or older and I agree to the{" "}
            <Link href="/privacy" className={textLink} target="_blank">
              Privacy Policy
            </Link>
            .
          </Check>
          <Check id={FIELD_ID.marketing} checked={v.marketing} onChange={(c) => set("marketing", c)} error={show("marketing")}>
            Tell me when my team plays. <span className="text-sage">{alertsOnly ? "(Stop any time.)" : "(Optional. Stop any time.)"}</span>
          </Check>
        </section>

        <button type="submit" disabled={busy} aria-busy={busy || undefined} className={`${btnPrimary} mt-8`}>
          {busy ? "Signing you up…" : alertsOnly ? "Get match-day alerts" : drawOpen ? "Join and enter the draw" : "Join the squad"}
        </button>
      </form>
    </>
  );
}

function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-5">
      <label htmlFor={id} className="mb-2 block text-body font-medium text-cream">
        {label}
      </label>
      {children}
      {help && !error ? (
        <p id={`${id}-help`} className="mt-1.5 text-small text-sage">
          {help}
        </p>
      ) : help ? (
        <span id={`${id}-help`} className="sr-only">
          {help}
        </span>
      ) : null}
      <FieldError id={`${id}-err`} error={error} />
    </div>
  );
}

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-small text-flag">
      {error}
    </p>
  );
}

function Check({
  id,
  checked,
  onChange,
  error,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 py-1">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          className={`peer mt-0.5 h-6 w-6 shrink-0 cursor-pointer appearance-none rounded-[4px] border-2 bg-turf bg-center bg-no-repeat transition-colors checked:border-gold checked:bg-gold checked:bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2020%2020%22%20fill=%22none%22%20stroke=%22%230B2A1E%22%20stroke-width=%222.6%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22m4.5%2010.5%203.5%203.5%207.5-8%22/%3E%3C/svg%3E')] ${error ? "border-flag" : "border-sage hover:border-cream"}`}
        />
        <span className="text-body text-cream">{children}</span>
      </label>
      <FieldError id={`${id}-err`} error={error} />
    </div>
  );
}
