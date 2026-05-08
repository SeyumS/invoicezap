import Link from "next/link";
import {
  Zap,
  Clock,
  MessageSquare,
  FileWarning,
  FileText,
  CreditCard,
  Bell,
  Check,
  ArrowRight,
  Quote,
} from "lucide-react";

// ── Shared data ───────────────────────────────────────────────────────────────

const FREE_FEATURES = [
  "3 invoices per month",
  "PDF generation & downloads",
  "Client management",
  "Manual payment reminders",
  "Basic dashboard",
];

const PRO_FEATURES = [
  "Unlimited invoices",
  "Automated 7, 14 & 30-day reminders",
  "Stripe payment links & tracking",
  "0.5% platform fee waived",
  "Priority email support",
  "Everything in Free",
];

// ── Nav ───────────────────────────────────────────────────────────────────────

function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-zinc-100 bg-white/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600">
            <Zap className="h-4 w-4 text-white" strokeWidth={2.5} />
          </div>
          <span className="text-[15px] font-bold tracking-tight text-zinc-900">InvoiceZap</span>
        </Link>

        <nav className="hidden items-center gap-7 sm:flex">
          <a href="#how-it-works" className="text-sm text-zinc-500 transition hover:text-zinc-900">How it works</a>
          <a href="#pricing" className="text-sm text-zinc-500 transition hover:text-zinc-900">Pricing</a>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/auth/login"
            className="text-sm font-medium text-zinc-600 transition hover:text-zinc-900"
          >
            Log in
          </Link>
          <Link
            href="/auth/signup"
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
          >
            Start free
          </Link>
        </div>
      </div>
    </header>
  );
}

// ── Hero ──────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section className="relative overflow-hidden bg-zinc-900 px-6 pb-24 pt-20 sm:pt-28">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-teal-600/10 blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-3xl text-center">
        {/* Badge */}
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-600/30 bg-teal-600/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-teal-400">
          <Zap className="h-3 w-3" strokeWidth={2.5} />
          Invoicing built for freelancers
        </div>

        {/* Headline */}
        <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl md:text-6xl">
          Stop chasing payments.{" "}
          <span className="text-teal-400">Start getting paid.</span>
        </h1>

        {/* Sub-headline */}
        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
          Send professional invoices in 60 seconds. Automatic reminders
          do the chasing for you — so you can focus on the work you love.
        </p>

        {/* CTAs */}
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/auth/signup"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition hover:bg-teal-500 sm:w-auto"
          >
            Start free — no card needed
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="#how-it-works"
            className="flex w-full items-center justify-center rounded-xl border border-zinc-700 px-8 py-3.5 text-sm font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-white sm:w-auto"
          >
            See how it works
          </a>
        </div>

        {/* Social proof strip */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {[
            "No credit card required",
            "Free forever plan",
            "Set up in 2 minutes",
          ].map((item) => (
            <span key={item} className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Check className="h-3.5 w-3.5 text-teal-500" strokeWidth={2.5} />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Bottom fade into white */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-zinc-50 to-transparent"
      />
    </section>
  );
}

// ── Pain points ───────────────────────────────────────────────────────────────

const PAIN_POINTS = [
  {
    icon: Clock,
    color: "bg-red-50 text-red-500",
    title: "Late payments kill your cashflow",
    body: "1 in 3 invoices is paid late. Every week you wait is a week you're effectively financing your client's business — for free.",
  },
  {
    icon: MessageSquare,
    color: "bg-orange-50 text-orange-500",
    title: "Chasing clients is exhausting",
    body: "Following up on money feels uncomfortable and unprofessional. You started freelancing to do great work, not to become a debt collector.",
  },
  {
    icon: FileWarning,
    color: "bg-yellow-50 text-yellow-600",
    title: "Spreadsheet invoices look amateurish",
    body: "Sending a Word doc or Excel file signals you're not established. Clients pay faster — and trust you more — when you look the part.",
  },
];

function PainPoints() {
  return (
    <section className="bg-zinc-50 px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="mb-12 text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-teal-600">
            Sound familiar?
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">
            Freelancing is hard enough
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-base text-zinc-500">
            Getting paid shouldn&apos;t be. These are the problems we built
            InvoiceZap to solve.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          {PAIN_POINTS.map(({ icon: Icon, color, title, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-[0_1px_6px_-1px_rgba(0,0,0,0.05)]"
            >
              <div className={`mb-5 inline-flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <h3 className="mb-2 text-[15px] font-bold text-zinc-900">{title}</h3>
              <p className="text-sm leading-relaxed text-zinc-500">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── How it works ──────────────────────────────────────────────────────────────

const STEPS = [
  {
    step: "01",
    icon: FileText,
    title: "Create your invoice in 60 seconds",
    body: "Pick a client, add line items, set a due date. InvoiceZap generates a polished PDF and a shareable payment link — instantly.",
  },
  {
    step: "02",
    icon: CreditCard,
    title: "Your client pays online with one click",
    body: "They receive a professional email with a secure payment link. Card, bank transfer — whatever works for them. You get notified the moment money lands.",
  },
  {
    step: "03",
    icon: Bell,
    title: "Automatic reminders handle the rest",
    body: "If the due date passes, we send polite 7, 14, and 30-day reminders on your behalf. You stay focused on work. We do the chasing.",
  },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-teal-600">
            Simple by design
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">
            From invoice to paid in three steps
          </h2>
        </div>

        <div className="relative grid gap-10 sm:grid-cols-3">
          {/* Connector line — desktop only */}
          <div
            aria-hidden
            className="absolute top-7 hidden h-px w-full bg-linear-to-r from-transparent via-zinc-200 to-transparent sm:block"
          />

          {STEPS.map(({ step, icon: Icon, title, body }) => (
            <div key={step} className="relative flex flex-col items-start sm:items-center sm:text-center">
              {/* Step bubble */}
              <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-teal-100 bg-teal-50 shadow-sm">
                <Icon className="h-6 w-6 text-teal-600" strokeWidth={1.75} />
                <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-[10px] font-bold text-white">
                  {step.replace("0", "")}
                </span>
              </div>
              <h3 className="mb-2 text-[15px] font-bold text-zinc-900">{title}</h3>
              <p className="text-sm leading-relaxed text-zinc-500">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Pricing ───────────────────────────────────────────────────────────────────

function Pricing() {
  return (
    <section id="pricing" className="bg-zinc-50 px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-4xl">
        <div className="mb-12 text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-teal-600">
            Pricing
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">
            Simple, transparent pricing
          </h2>
          <p className="mt-3 text-base text-zinc-500">
            Start free. Upgrade when you&apos;re ready to grow.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 sm:items-start">
          {/* Free */}
          <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-8 shadow-[0_1px_6px_-1px_rgba(0,0,0,0.05)]">
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">Free</p>
            <div className="mt-3 flex items-end gap-1">
              <span className="text-4xl font-extrabold text-zinc-900">$0</span>
              <span className="mb-1 text-sm text-zinc-400">/month</span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">No credit card required</p>

            <ul className="mb-8 mt-6 flex-1 space-y-3">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-zinc-600">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                  {f}
                </li>
              ))}
            </ul>

            <Link
              href="/auth/signup"
              className="flex items-center justify-center rounded-xl border border-zinc-200 py-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50"
            >
              Get started free
            </Link>
          </div>

          {/* Pro */}
          <div className="relative flex flex-col rounded-2xl border-2 border-teal-500 bg-white p-8 shadow-[0_4px_24px_-4px_rgba(29,158,117,0.18)]">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-white shadow-sm">
                <Zap className="h-3 w-3" strokeWidth={2.5} />
                Most popular
              </span>
            </div>

            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">Pro</p>
            <div className="mt-3 flex items-end gap-1">
              <span className="text-4xl font-extrabold text-zinc-900">$12</span>
              <span className="mb-1 text-sm text-zinc-400">/month</span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">Billed monthly, cancel anytime</p>

            <ul className="mb-8 mt-6 flex-1 space-y-3">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-zinc-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-500" />
                  {f}
                </li>
              ))}
            </ul>

            <Link
              href="/auth/signup"
              className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700"
            >
              <Zap className="h-4 w-4" strokeWidth={2.5} />
              Start with Pro
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Testimonials ──────────────────────────────────────────────────────────────

const TESTIMONIALS = [
  {
    initials: "SM",
    color: "bg-violet-600",
    name: "Sarah M.",
    role: "Graphic Designer",
    quote:
      "I used to spend an hour every week following up on invoices. InvoiceZap's automatic reminders handle all that now. I recovered over $3,400 in late payments last month without a single uncomfortable email.",
  },
  {
    initials: "JK",
    color: "bg-blue-600",
    name: "James K.",
    role: "Freelance Developer",
    quote:
      "Sent my first invoice in under two minutes. My client clicked the link, paid by card, and I got a notification. That's it. I've been chasing PayPal requests for three years — I'm not going back.",
  },
  {
    initials: "PL",
    color: "bg-orange-500",
    name: "Priya L.",
    role: "Marketing Consultant",
    quote:
      "Professional invoices used to mean fighting with Word templates and PDF converters. Now I just enter the details and it's done. My clients actually comment on how polished everything looks.",
  },
];

function Testimonials() {
  return (
    <section className="bg-white px-6 py-20 sm:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="mb-12 text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-teal-600">
            Real freelancers. Real results.
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">
            What our users are saying
          </h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          {TESTIMONIALS.map(({ initials, color, name, role, quote }) => (
            <div
              key={name}
              className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-7"
            >
              <Quote className="mb-4 h-6 w-6 text-teal-300" strokeWidth={1.5} />
              <p className="flex-1 text-sm leading-relaxed text-zinc-600">{quote}</p>
              <div className="mt-6 flex items-center gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${color}`}>
                  {initials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">{name}</p>
                  <p className="text-xs text-zinc-400">{role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── CTA Banner ────────────────────────────────────────────────────────────────

function CtaBanner() {
  return (
    <section className="bg-teal-600 px-6 py-16 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Ready to get paid on time?
        </h2>
        <p className="mt-4 text-base text-teal-100">
          Join hundreds of freelancers who stopped chasing invoices and
          started growing their business.
        </p>
        <Link
          href="/auth/signup"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-8 py-3.5 text-sm font-bold text-teal-700 shadow-lg transition hover:bg-teal-50"
        >
          Start for free — no card needed
          <ArrowRight className="h-4 w-4" />
        </Link>
        <p className="mt-4 text-xs text-teal-200">
          Free plan available. Upgrade anytime.
        </p>
      </div>
    </section>
  );
}

// ── Footer ────────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer className="bg-zinc-900 px-6 py-14">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 sm:grid-cols-4">
          {/* Brand */}
          <div className="sm:col-span-1">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600">
                <Zap className="h-4 w-4 text-white" strokeWidth={2.5} />
              </div>
              <span className="text-[15px] font-bold text-white">InvoiceZap</span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">
              Professional invoicing for freelancers. Send, track, and get
              paid — automatically.
            </p>
          </div>

          {/* Links */}
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-zinc-500">
              Product
            </p>
            <ul className="space-y-2.5">
              {[
                { label: "How it works", href: "#how-it-works" },
                { label: "Pricing", href: "#pricing" },
                { label: "Dashboard", href: "/dashboard" },
              ].map(({ label, href }) => (
                <li key={label}>
                  <a href={href} className="text-sm text-zinc-400 transition hover:text-white">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-zinc-500">
              Account
            </p>
            <ul className="space-y-2.5">
              {[
                { label: "Sign up free", href: "/auth/signup" },
                { label: "Log in", href: "/auth/login" },
              ].map(({ label, href }) => (
                <li key={label}>
                  <Link href={href} className="text-sm text-zinc-400 transition hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-zinc-500">
              Legal
            </p>
            <ul className="space-y-2.5">
              {["Privacy policy", "Terms of service"].map((label) => (
                <li key={label}>
                  <span className="cursor-not-allowed text-sm text-zinc-600">{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-zinc-800 pt-8 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
          <p className="text-xs text-zinc-600">
            © {new Date().getFullYear()} InvoiceZap. All rights reserved.
          </p>
          <p className="text-xs text-zinc-700">
            Built for freelancers who value their time.
          </p>
        </div>
      </div>
    </footer>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <Nav />
      <Hero />
      <PainPoints />
      <HowItWorks />
      <Pricing />
      <Testimonials />
      <CtaBanner />
      <Footer />
    </div>
  );
}
