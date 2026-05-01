import Link from "next/link";

const features = [
  {
    icon: "🔒",
    title: "Trustless Escrow",
    desc: "Funds are locked in a smart contract, not on a platform. Neither party can touch the money until milestones are approved.",
  },
  {
    icon: "🎯",
    title: "Milestone Payments",
    desc: "Break work into verifiable deliverables. Clients approve each stage; freelancers get paid automatically on-chain.",
  },
  {
    icon: "⚖️",
    title: "Dispute Resolution",
    desc: "Built-in arbitration for when things go sideways. Every dispute is recorded permanently on-chain.",
  },
  {
    icon: "🔑",
    title: "Wallet Authentication",
    desc: "Sign in with Ethereum — no email, no password. Your wallet is your identity on the platform.",
  },
  {
    icon: "📋",
    title: "Transparent History",
    desc: "Every contract, payment, and resolution is publicly auditable. No black boxes, no surprises.",
  },
  {
    icon: "⚡",
    title: "Instant Settlement",
    desc: "Approved milestones release USDC directly to the freelancer's wallet. No withdrawal delays.",
  },
];

const steps = [
  { n: "01", title: "Post a Job", desc: "Describe your project, set a budget, and list required skills." },
  { n: "02", title: "Receive Proposals", desc: "Freelancers submit bids with their rate and a breakdown of milestones." },
  { n: "03", title: "Fund Escrow", desc: "Accept a bid and lock USDC into the smart contract. Work begins." },
  { n: "04", title: "Review Deliverables", desc: "Freelancers submit work for each milestone. You approve or dispute." },
  { n: "05", title: "Payment Released", desc: "Approved milestone? Funds transfer on-chain instantly — no delays." },
];

export default function HomePage() {
  return (
    <div className="overflow-x-hidden">
      {/* ── Hero ── */}
      <section className="relative min-h-[88vh] flex items-center grid-bg">
        {/* Ambient glow */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[500px]
                          bg-amber-500/8 blur-[140px] rounded-full" />
        </div>

        <div className="max-w-5xl mx-auto px-6 py-24 text-center relative z-10 animate-fade-in">
          {/* Status chip */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full
                          bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm mb-10">
            <span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-pulse-amber" />
            Live on Sepolia Testnet
          </div>

          {/* Headline */}
          <h1 className="font-display text-6xl md:text-7xl lg:text-8xl font-bold
                         text-[#e2e8f0] leading-[1.05] mb-6 tracking-tight">
            Freelance without
            <br />
            <span className="text-amber-400">trust.</span>
          </h1>

          <p className="text-xl text-[#94a3b8] max-w-2xl mx-auto mb-12 leading-relaxed">
            Post jobs, submit proposals, and receive payments secured by on-chain milestone escrow.
            No middlemen. No broken promises. Just code.
          </p>

          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/jobs" className="btn-primary text-base px-8 py-3">
              Browse Jobs
            </Link>
            <Link href="/jobs/new" className="btn-outline text-base px-8 py-3">
              Post a Job
            </Link>
          </div>
        </div>
      </section>

      {/* ── Stats bar ── */}
      <div className="border-y border-[#1c2333] bg-[#0a0d14]">
        <div className="max-w-4xl mx-auto px-6 py-8 grid grid-cols-3 divide-x divide-[#1c2333]">
          {[
            { label: "Jobs Posted", value: "2.4k+", sub: "and growing" },
            { label: "USDC in Escrow", value: "$180k+", sub: "fully on-chain" },
            { label: "Contracts Settled", value: "99.2%", sub: "success rate" },
          ].map((stat) => (
            <div key={stat.label} className="text-center px-6">
              <p className="font-display text-3xl font-bold text-amber-400 mb-1">{stat.value}</p>
              <p className="font-medium text-[#e2e8f0] text-sm">{stat.label}</p>
              <p className="text-[#475569] text-xs mt-0.5">{stat.sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Features ── */}
      <section className="max-w-5xl mx-auto px-6 py-24">
        <div className="text-center mb-14">
          <h2 className="font-display text-4xl font-bold text-[#e2e8f0] mb-4">
            Built for <span className="text-amber-400">the trustless web</span>
          </h2>
          <p className="text-[#94a3b8] max-w-xl mx-auto">
            Every feature is designed around the principle that you shouldn&apos;t have to trust a platform.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <div
              key={f.title}
              className="card card-hover card-accent p-6 group"
              style={{ animationDelay: `${i * 0.05}s` }}
            >
              <div className="text-2xl mb-4">{f.icon}</div>
              <h3 className="font-semibold text-[#e2e8f0] mb-2">{f.title}</h3>
              <p className="text-[#94a3b8] text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="border-t border-[#1c2333] bg-[#0a0d14]">
        <div className="max-w-4xl mx-auto px-6 py-24">
          <div className="text-center mb-14">
            <h2 className="font-display text-4xl font-bold text-[#e2e8f0] mb-4">
              How it works
            </h2>
            <p className="text-[#94a3b8]">Five steps from posting to payment.</p>
          </div>

          <div className="space-y-4">
            {steps.map((step, i) => (
              <div key={step.n} className="card card-hover flex items-start gap-6 p-5">
                <span className="font-display text-2xl font-bold text-amber-500/40 w-10 shrink-0 mt-0.5">
                  {step.n}
                </span>
                <div>
                  <p className="font-semibold text-[#e2e8f0] mb-1">{step.title}</p>
                  <p className="text-[#94a3b8] text-sm">{step.desc}</p>
                </div>
                {i < steps.length - 1 && (
                  <div className="ml-auto text-[#2d3a55] self-center shrink-0">→</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA footer ── */}
      <section className="border-t border-[#1c2333]">
        <div className="max-w-3xl mx-auto px-6 py-24 text-center">
          <h2 className="font-display text-4xl font-bold text-[#e2e8f0] mb-4">
            Ready to work on-chain?
          </h2>
          <p className="text-[#94a3b8] mb-10">
            Connect your MetaMask wallet and start finding work or hiring talent today.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/auth" className="btn-primary px-8 py-3 text-base">
              Connect Wallet
            </Link>
            <Link href="/jobs" className="btn-ghost px-8 py-3 text-base text-[#94a3b8]">
              Browse without signing in →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
