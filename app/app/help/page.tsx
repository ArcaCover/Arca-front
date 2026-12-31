"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { CalendarClock, ChevronDown, Mail } from "lucide-react";
import { ROLE_PERMISSIONS, ROLES } from "@arca/contracts";

import { useApp } from "@/components/app/AppContext";
import { Card, PageHeader, buttonClass, inputClass, usePreview } from "@/components/app/ui";
import { PERMISSION_LABEL, ROLE_LABEL, listedPermissions } from "@/lib/app/labels";

const EMAIL = "hello@arcacover.com";
const CALENDLY = "https://calendly.com/arcacover/discovery";

// Read from the API's own permission table, so this answer cannot drift from what the back allows.
function RolesAnswer() {
  const { me } = useApp();
  return (
    <>
      <ul className="space-y-2">
        {ROLES.map(role => (
          <li key={role}>
            <span className="font-semibold">{ROLE_LABEL[role]}</span> can{" "}
            {listedPermissions(ROLE_PERMISSIONS[role], me.claimsEnabled).map(permission => PERMISSION_LABEL[permission]).join(", ")}.
          </li>
        ))}
      </ul>
      <p className="mt-3">An admin cannot change or remove an owner, nor make anyone an owner.</p>
    </>
  );
}

type Question = {
  question: string;
  answer: ReactNode;
  /** Asked only while the API says claims are on (`/me`, DN-15 §11). */
  claims?: true;
};

function DeletionAnswer() {
  const { me } = useApp();
  return (
    <>
      <p>
        The owner sends a deletion request from Settings. It is only a request: a person at ARCA reviews it, and nothing is
        deleted before then. Access continues while the request is pending.
      </p>
      {me.claimsEnabled && <p className="mt-2">An organization with an open claim cannot be deleted.</p>}
    </>
  );
}

const FAQ: Question[] = [
  {
    question: "What is the AI Governance Score?",
    answer: (
      <>
        <p>
          A number from 0 to 100 that estimates how exposed your firm is to malpractice risk from the way it uses AI. A higher
          score means lower exposure.
        </p>
        <p className="mt-2">
          The scan reads public signals about your firm and scores three categories: AI &amp; Data Governance, Professional
          Standing and Firm Maturity. Reputation is shown as context and does not count toward the score. The assessment adds
          your own answers about the AI tools you use, how their work is reviewed and how client data is protected.
        </p>
      </>
    ),
  },
  {
    question: "How do I get a policy?",
    answer: (
      <p>
        Run a scan and the assessment. When the results end in a quote, you choose the limit and how to pay, and pay on
        Stripe&apos;s secure page. The policy is issued as soon as the payment is confirmed, and it appears under Coverage.
      </p>
    ),
  },
  {
    question: "How do I report an incident?",
    claims: true,
    answer: (
      <>
        <p>
          An owner or admin opens Claims and chooses Report an incident. The form asks when your firm learned of it, what
          happened, which AI systems were involved and who ARCA should contact. You can save a draft and submit it later.
        </p>
        <p className="mt-2">
          Your organization needs an issued policy. If yours has ended, you can still send a report. After you submit it, the
          claim stays under Claims with its status and anything ARCA asks you for.
        </p>
      </>
    ),
  },
  { question: "Who sees what in my organization?", answer: <RolesAnswer /> },
  { question: "How do I delete my organization?", answer: <DeletionAnswer /> },
];

function Faq() {
  const { me } = useApp();
  const base = useId();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Card title="Frequently asked questions">
      <ul className="divide-y divide-marino/10">
        {FAQ.filter(item => !item.claims || me.claimsEnabled).map((item, index) => {
          const expanded = open === index;
          const panel = `${base}-answer-${index}`;
          return (
            <li key={item.question}>
              <h3>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panel}
                  onClick={() => setOpen(expanded ? null : index)}
                  className="flex w-full items-center justify-between gap-3 py-4 text-left text-sm font-semibold"
                >
                  {item.question}
                  <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>
              </h3>
              <div id={panel} hidden={!expanded} className="pb-4 text-sm text-marino/75">
                {item.answer}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Feedback() {
  const id = useId();
  const preview = usePreview();
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    preview(`Feedback is not sent from here yet. Meanwhile, write to ${EMAIL}.`);
  }
  return (
    <Card title="Send feedback" description="Tell us what is missing or what got in your way.">
      <form onSubmit={onSubmit}>
        <label htmlFor={`${id}-feedback`} className="text-sm font-semibold">
          Your feedback
        </label>
        <textarea id={`${id}-feedback`} name="feedback" rows={4} required className={inputClass} />
        <p className="mt-2 text-xs text-marino/60">Preview only: nothing is sent from this form yet.</p>
        <button type="submit" className={`${buttonClass.primary} mt-4`}>
          Send feedback
        </button>
      </form>
    </Card>
  );
}

export default function HelpPage() {
  return (
    <>
      <PageHeader eyebrow="Help" title="Help and support" description="Answers to common questions, and how to reach ARCA." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Faq />
        </div>
        <div className="space-y-6">
          <Card title="Contact ARCA">
            <ul className="space-y-2 text-sm">
              <li>
                <a href={`mailto:${EMAIL}`} className="flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-bruma">
                  <Mail aria-hidden className="h-4 w-4" />
                  {EMAIL}
                </a>
              </li>
              <li>
                <a href={CALENDLY} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-bruma">
                  <CalendarClock aria-hidden className="h-4 w-4" />
                  Book a call with ARCA
                </a>
              </li>
            </ul>
          </Card>
          <Feedback />
        </div>
      </div>
    </>
  );
}
