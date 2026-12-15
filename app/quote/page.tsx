"use client";

import { Suspense, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CircleAlert, Loader2 } from "lucide-react";

import { ArcaWordmark } from "@/components/brand/ArcaWordmark";
import { ApiError, startScan } from "@/lib/api/client";
import { rememberSession } from "@/lib/api/session";
import { publishDebugState, sentDebugScenario } from "@/lib/debug/bridge";
import { isEmailProviderAddress, isEmailProviderDomain } from "@/lib/email-providers";
import { lockedMessage } from "@/lib/reassessment-locked";
import { shake } from "@/lib/shake";

// Enough to catch a typo, not enough to argue with RFC 5322.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The API accepts any email and never scores it: the scan reads the firm's website and
// the public registries, nothing else. A consumer mailbox is therefore fine, and saying
// otherwise would promise a better result the API does not deliver. The one thing it
// refuses is a mail provider typed in as the firm's website.
const PROVIDER_AS_WEBSITE =
  "That's an email provider, not your firm's website. Enter your firm's own site.";

const SESSION_EXPIRED = "Your session has ended. Enter your email and website to start a new scan.";

// Another screen sends an ended scan session here (/quote?expired=1).
function ExpiredNotice() {
  if (useSearchParams().get("expired") !== "1") return null;
  return (
    <p role="status" className="mt-5 rounded-xl bg-bruma px-3 py-2.5 text-sm leading-5 text-marino">
      {SESSION_EXPIRED}
    </p>
  );
}

const LABEL_CLASS = "mb-2 block font-heading text-[13px] font-semibold tracking-[0.02em] text-marino";

const INPUT_CLASS =
  "w-full rounded-xl border-[1.5px] border-marino/20 bg-white px-4 py-3.5 text-base leading-6 text-marino transition-colors placeholder:text-marino/50 focus:border-cielo focus:outline-none focus:ring-[3px] focus:ring-cielo/25 aria-invalid:border-rojo";

// Red marks the state (border and icon); the message stays marino, because rojo text on
// this panel reads at 3.6:1 and fails AA.
const ERROR_PANEL_CLASS =
  "flex items-start gap-2 rounded-xl border border-rojo/50 bg-rojo/10 px-3 py-2.5 text-sm leading-5 text-marino";

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className={`mt-2.5 ${ERROR_PANEL_CLASS}`}>
      <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-rojo" />
      <span>{children}</span>
    </p>
  );
}

function waitMessage(seconds: number | undefined) {
  if (!seconds) return "You have run several scans recently. Please try again a little later.";
  const minutes = Math.ceil(seconds / 60);
  return `You have run several scans recently. Please try again in about ${
    minutes <= 1 ? "a minute" : `${minutes} minutes`
  }.`;
}

export default function QuotePage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [domain, setDomain] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [domainTouched, setDomainTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Errors the API returned, kept apart from the local validation above.
  const [domainRejected, setDomainRejected] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const domainInput = useRef<HTMLInputElement>(null);

  const emailError = !emailTouched
    ? null
    : !email.trim()
      ? "Please enter your work email."
      : !EMAIL_PATTERN.test(email.trim())
        ? "Please enter a valid email address."
        : null;

  const usesFreeMailbox =
    !emailError && EMAIL_PATTERN.test(email.trim()) && isEmailProviderAddress(email.trim());

  const domainError =
    domainRejected ??
    (domainTouched && !domain.trim()
      ? "Please enter your firm's website."
      : domainTouched && isEmailProviderDomain(domain)
        ? PROVIDER_AS_WEBSITE
        : null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setEmailTouched(true);
    setDomainTouched(true);
    setDomainRejected(null);
    setFormError(null);

    const emailRefused = !EMAIL_PATTERN.test(email.trim());
    const domainRefused = !domain.trim() || isEmailProviderDomain(domain);
    if (emailRefused) shake(emailInput.current);
    if (domainRefused) shake(domainInput.current);
    if (emailRefused || domainRefused) return;

    setSubmitting(true);
    try {
      // The API records the lead as part of starting the scan: email and canonical domain
      // both land on the `scans` row. The front does not write to the database itself
      // (CLAUDE.md §3: business logic lives behind the API).
      const started = await startScan({ email: email.trim(), domain: domain.trim() });
      publishDebugState("quote", {
        scanId: started.scanId,
        lastError: null,
        response: { status: started.status, cached: "cached" in started ? started.cached : false },
        sentScenario: sentDebugScenario(),
      });
      rememberSession(started.scanId, started.sessionToken);

      // Only the scanId travels in the URL from here. The email and the domain are insured
      // data and do not belong in a link, a referrer or browser history (CLAUDE.md §8).
      const next = started.status === "COMPLETED"
        // Cached domain: the result already exists, so there is nothing to wait for.
        ? `/score?scan=${encodeURIComponent(started.scanId)}`
        : `/quote/scanning?scan=${encodeURIComponent(started.scanId)}`;
      router.push(next);
    } catch (error) {
      setSubmitting(false);
      publishDebugState("quote", {
        scanId: null,
        lastError: error instanceof ApiError
          ? { code: error.code, retryAfter: error.retryAfter ?? null }
          : { code: "unexpected", retryAfter: null },
        response: null,
        sentScenario: sentDebugScenario(),
      });
      if (!(error instanceof ApiError)) {
        setFormError("Something went wrong starting your scan. Please try again.");
        return;
      }
      if (error.code === "personal_email_domain") {
        setDomainRejected(PROVIDER_AS_WEBSITE);
        shake(domainInput.current);
        return;
      }
      if (error.code === "invalid_domain" || error.code === "invalid_request") {
        setDomainRejected("We could not reach that website. Check the address and try again.");
        shake(domainInput.current);
        return;
      }
      if (error.code === "reassessment_locked") {
        setFormError(lockedMessage(error.availableFrom));
        return;
      }
      setFormError(error.code === "rate_limited" ? waitMessage(error.retryAfter) : error.message);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 pb-[72px] pt-12 sm:pb-28 sm:pt-16">
      <div className="w-full max-w-[420px] sm:max-w-[460px]">
        <ArcaWordmark className="mx-auto block h-auto w-[92px] text-marino sm:w-[104px]" />

        <h1 className="mt-8 text-center font-heading text-[32px] font-bold leading-9 tracking-[-0.025em] text-marino sm:mt-11 sm:text-[42px] sm:leading-[46px]">
          Let&apos;s scan your firm.
        </h1>
        <p className="mx-auto mt-3.5 text-balance text-center text-base leading-[26px] text-marino/80 sm:mt-4 sm:text-[17px] sm:leading-[27px]">
          Enter your work email and your firm&apos;s website. We&apos;ll analyze your AI
          risk exposure in under 60 seconds.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 sm:mt-10" noValidate>
          <div>
            <label htmlFor="quote-email" className={LABEL_CLASS}>
              Work email
            </label>
            {/* aria-label repeats the label on purpose: the debug "Fill mock firm" finds the field by it. */}
            <input
              ref={emailInput}
              id="quote-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTouched(true)}
              aria-label="Work email"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "quote-email-error" : undefined}
              className={INPUT_CLASS}
            />
            {emailError && <FieldError id="quote-email-error">{emailError}</FieldError>}
            {usesFreeMailbox && (
              <p
                className="mt-2.5 text-sm leading-5"
                // Oro-oscuro on its own reads at 2.27:1 over the canvas. Pulled
                // towards marino until it clears AA at 4.86:1, still warm enough
                // to say "note" rather than "error".
                style={{
                  color:
                    "color-mix(in srgb, var(--color-oro-oscuro) 55%, var(--color-marino))",
                }}
              >
                A personal email works fine. The scan only reads your firm&apos;s website.
              </p>
            )}
          </div>

          <div className="mt-[18px]">
            <label htmlFor="quote-website" className={LABEL_CLASS}>
              Firm website
            </label>
            <input
              ref={domainInput}
              id="quote-website"
              type="text"
              value={domain}
              onChange={(e) => {
                setDomain(e.target.value);
                setDomainRejected(null);
              }}
              onBlur={() => setDomainTouched(true)}
              placeholder="smithlaw.com"
              aria-label="Firm website"
              aria-invalid={Boolean(domainError)}
              aria-describedby={domainError ? "quote-website-error" : undefined}
              className={INPUT_CLASS}
            />
            {domainError && <FieldError id="quote-website-error">{domainError}</FieldError>}
          </div>

          {/* Its own Suspense: only this line waits for the URL, and the form still prerenders. */}
          {!formError && !submitting && (
            <Suspense fallback={null}>
              <ExpiredNotice />
            </Suspense>
          )}

          {formError && (
            <p role="alert" className={`mt-5 ${ERROR_PANEL_CLASS}`}>
              <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-rojo" />
              <span>{formError}</span>
            </p>
          )}

          <button
            type="submit"
            // Only while sending: an empty form stays clickable and the click runs the validation.
            disabled={submitting}
            className="cta-glow group mt-7 flex w-full cursor-pointer items-center justify-center gap-3.5 rounded-full bg-oro py-2.5 pl-6 pr-2.5 font-heading text-[17px] font-medium tracking-tight text-marino transition-transform duration-200 hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
          >
            {submitting ? (
              <Loader2 aria-label="Scanning" className="my-[7px] h-6 w-6 animate-spin motion-reduce:animate-none" />
            ) : (
              <>
                Scan my firm
                <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white transition-transform duration-300 group-hover:translate-x-0.5">
                  <ArrowRight aria-hidden className="h-4 w-4" />
                </span>
              </>
            )}
          </button>
        </form>

        <p className="mt-[18px] text-balance text-center text-[13px] leading-5 text-marino/80 sm:mt-5">
          By continuing, you agree to Arca&apos;s{" "}
          {/* TODO: link to legal pages */}
          <a href="#" className="underline underline-offset-2 hover:text-marino">
            Terms of Service
          </a>{" "}
          and{" "}
          <a href="#" className="underline underline-offset-2 hover:text-marino">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </main>
  );
}
