import React, { useState } from 'react';
import { ArrowRight, BadgeCheck, Menu, PackageCheck, QrCode, ShoppingBag, Store, Timer, Truck, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/common/Button';

const steps = [
  { title: 'Find Your Campus Pantry', shortTitle: 'Find your pantry', description: 'Visit a participating pantry inside your campus or hostel.', icon: QrCode },
  { title: 'Shop What You Need', shortTitle: 'Shop your essentials', description: 'Choose everyday essentials from your selected pantry.', icon: ShoppingBag },
  { title: 'Collect and Go', shortTitle: 'Collect your order', description: 'Show your receipt and pick up your order at the pantry.', icon: PackageCheck },
];

const benefits = [
  { title: 'Zero Delivery Charges', description: 'Collect on campus without a delivery fee.', icon: Truck },
  { title: 'Campus-Exclusive Access', description: 'A shopping experience designed for your campus.', icon: BadgeCheck },
  { title: 'Pantry Stock Visibility', description: 'Check availability at your selected pantry.', icon: Store },
  { title: 'Quick Counter Collection', description: 'Pick up your order directly at the counter.', icon: Timer },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const getStarted = () => navigate('/auth');
  const closeMenu = () => setMenuOpen(false);
  const sectionLinks = [
    { label: 'Home', href: '#home' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'About', href: '#about' },
  ];

  return (
    <div className="min-h-screen bg-white text-ink-primary">
      <header className="sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <BrandLogo to="/" />

          <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
            {sectionLinks.map(({ label, href }) => (
              <a key={href} href={href} className="text-sm font-medium text-ink-secondary transition-colors hover:text-brand-orange-hover">{label}</a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <Link to="/auth" className="rounded-lg border border-surface-border px-4 py-2 text-sm font-semibold text-ink-primary transition-colors hover:border-brand-orange-strong hover:text-brand-orange-hover">Sign In</Link>
            <Button size="sm" onClick={getStarted}>Get Started</Button>
          </div>

          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
            className="grid h-10 w-10 place-items-center rounded-lg border border-surface-border text-ink-primary transition-colors hover:bg-surface-subtle lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <nav id="mobile-navigation" aria-label="Mobile navigation" className={`${menuOpen ? 'block' : 'hidden'} border-t border-surface-border bg-white px-5 py-3 lg:hidden`}>
          <div className="mx-auto flex max-w-6xl flex-col gap-1">
            {sectionLinks.map(({ label, href }) => (
              <a key={href} href={href} onClick={closeMenu} className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-brand-orange-hover">{label}</a>
            ))}
            <Link to="/auth" onClick={closeMenu} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-primary hover:bg-surface-subtle">Sign In</Link>
            <Button size="sm" className="mt-1 w-full" onClick={() => { closeMenu(); getStarted(); }}>Get Started</Button>
          </div>
        </nav>
      </header>

      <main>
        <section id="home" className="scroll-mt-20 bg-[#FFF7F0] px-5 py-12 sm:px-8 sm:py-14 lg:py-16">
          <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <p className="text-xs font-bold tracking-[0.16em] text-brand-orange-hover">A BETTER WAY TO SHOP ON CAMPUS</p>
              <h1 className="mt-4 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight text-ink-primary sm:text-5xl lg:text-4xl xl:text-5xl">
                <span className="block">Your Campus. Your Pantry.</span>
                <span className="block text-brand-orange-hover">Your Convenience.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-ink-secondary sm:text-lg">
                Everyday essentials are closer than ever. Shop from your campus pantry and collect your order conveniently.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button size="lg" onClick={getStarted} rightIcon={<ArrowRight className="h-4 w-4" />}>Get Started</Button>
                <a href="#how-it-works" className="inline-flex h-12 items-center justify-center rounded-xl border border-surface-border bg-white px-5 text-sm font-semibold text-ink-primary transition-colors hover:border-brand-orange-strong hover:text-brand-orange-hover">Explore How It Works</a>
              </div>
            </div>

            <aside aria-label="Campus shopping, made simple" className="rounded-2xl border border-orange-100 bg-white p-6 shadow-sm sm:p-7 lg:col-span-5">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.12em] text-brand-orange-hover">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-orange" /> CAMPUS SHOPPING, MADE SIMPLE
              </div>
              <div className="divide-y divide-surface-border">
                {steps.map(({ shortTitle, icon: Icon }, index) => (
                  <div key={shortTitle} className="flex items-center gap-4 py-4 first:pt-3 last:pb-1">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-orange-light text-brand-orange-hover"><Icon className="h-5 w-5" /></span>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="text-xs font-bold tabular-nums text-ink-muted">0{index + 1}</span>
                      <span className="text-sm font-semibold text-ink-primary sm:text-base">{shortTitle}</span>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 px-5 py-11 sm:px-8 sm:py-12 lg:py-16">
          <div className="mx-auto max-w-6xl">
            <div className="mb-7 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[0.14em] text-brand-orange-hover">THREE SIMPLE STEPS</p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">How It Works</h2>
              </div>
            </div>
            <div className="grid gap-7 lg:grid-cols-3 lg:gap-8">
              {steps.map(({ title, description, icon: Icon }, index) => (
                <article key={title} className="border-b border-surface-border pb-6 last:border-0 lg:border-0 lg:pb-0">
                  <div className="flex items-center gap-4">
                    <span className="text-4xl font-bold leading-none tracking-tight text-orange-100">0{index + 1}</span>
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-orange-light text-brand-orange-hover"><Icon className="h-5 w-5" /></span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-ink-primary">{title}</h3>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-ink-secondary">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="benefits" className="border-y border-orange-100 bg-[#FFF7F0] px-5 py-11 sm:px-8 sm:py-12 lg:py-16">
          <div className="mx-auto max-w-6xl">
            <div className="mb-6">
              <p className="text-xs font-bold tracking-[0.14em] text-brand-orange-hover">CAMPUS PANTRY BENEFITS</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">A little more convenient, every day.</h2>
            </div>
            <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2 xl:grid-cols-4">
              {benefits.map(({ title, description, icon: Icon }) => (
                <article key={title} className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-brand-orange-hover ring-1 ring-orange-100"><Icon className="h-4 w-4" /></span>
                  <div><h3 className="text-sm font-bold leading-5 text-ink-primary">{title}</h3><p className="mt-1 text-xs leading-5 text-ink-secondary">{description}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="scroll-mt-20 px-5 py-11 sm:px-8 sm:py-12 lg:py-16">
          <div className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2 sm:items-center sm:gap-10 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <p className="text-xs font-bold tracking-[0.14em] text-brand-orange-hover">ABOUT CAMPUS PANTRY</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">Everyday Essentials, Closer to You.</h2>
            </div>
            <p className="max-w-prose text-base leading-7 text-ink-secondary lg:col-span-2">
              Campus Pantry connects physical campus stores with a convenient digital shopping experience. Students can discover everyday essentials, place an order and collect it directly from their campus pantry.
            </p>
          </div>
        </section>

        <section className="px-5 pb-11 sm:px-8 sm:pb-12 lg:pb-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 rounded-2xl bg-ink-primary px-6 py-9 text-white sm:flex-row sm:items-center sm:justify-between sm:px-9 sm:py-10">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Make Campus Shopping Simpler.</h2>
              <p className="mt-2 text-base leading-6 text-white/75">Your everyday essentials are just a few steps away.</p>
            </div>
            <Button onClick={getStarted} rightIcon={<ArrowRight className="h-4 w-4" />}>Get Started</Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-surface-border bg-white px-5 py-6 sm:px-8">
        <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 sm:items-center">
          <div>
            <BrandLogo to="/" />
            <p className="mt-2 max-w-sm text-xs leading-5 text-ink-muted">Everyday essentials, available at your campus pantry.</p>
          </div>
          <nav aria-label="Footer navigation" style={{ columnGap: '1rem', rowGap: '0.75rem' }} className="flex flex-wrap items-center text-sm font-medium text-ink-secondary sm:justify-self-end">
            <a href="#home" className="whitespace-nowrap px-1 hover:text-brand-orange-hover">Home</a>
            <a href="#how-it-works" className="whitespace-nowrap px-1 hover:text-brand-orange-hover">How It Works</a>
            <a href="#about" className="whitespace-nowrap px-1 hover:text-brand-orange-hover">About</a>
            <Link to="/auth" className="whitespace-nowrap px-1 hover:text-brand-orange-hover">Sign In</Link>
            <button onClick={getStarted} className="whitespace-nowrap px-1 font-semibold text-brand-orange-hover hover:text-brand-orange-hover">Get Started</button>
          </nav>
        </div>
        <div className="mx-auto mt-5 max-w-6xl border-t border-surface-border pt-4 text-xs text-ink-muted">© {new Date().getFullYear()} Swiggy Campus Pantry</div>
      </footer>
    </div>
  );
};
