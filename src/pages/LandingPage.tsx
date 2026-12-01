import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  IndianRupee,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import { RoleSwitcher } from '@/components/common/RoleSwitcher';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { QrCodeView } from '@/components/common/QrCodeView';
import { useAppStore } from '@/store/useAppStore';
import { formatINR } from '@/utils/format';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const products = useAppStore((s) => s.products);
  const switchDemoRole = useAppStore((s) => s.switchDemoRole);

  const bundles = products.filter((p) => p.isBundle && p.isActive).slice(0, 4);

  const handleExplorePantry = () => {
    switchDemoRole('student');
    navigate('/student/pantry');
  };

  const handleGetStarted = () => {
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-surface-canvas text-ink-primary">
      <DisclaimerBanner />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <BrandLogo to="/" />
          <div className="flex items-center gap-3">
            <div className="hidden md:block">
              <RoleSwitcher />
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/auth')}>
              Sign In
            </Button>
            <Button size="sm" onClick={handleGetStarted}>
              Get Started
            </Button>
          </div>
        </div>
        <div className="border-t border-surface-border/70 px-4 py-1.5 md:hidden">
          <div className="flex justify-center">
            <RoleSwitcher />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-surface-border bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-orange-muted bg-brand-orange-light px-3.5 py-1.5 text-xs font-bold text-brand-orange-hover">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Pilot Prototype • Gautam Buddha University Hostels</span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-ink-primary sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Your Campus. Your Pantry.{' '}
              <span className="text-brand-orange">Your Convenience.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              Scan the QR inside your hostel lobby, pick midnight snacks, beverages, and exam-week bundles from live shelf stock, pay digitally with{' '}
              <strong className="font-bold text-ink-primary">₹0 delivery fee</strong>, and collect in seconds.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={handleGetStarted} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Get Started
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={handleExplorePantry}
                leftIcon={<Store className="h-4 w-4 text-brand-orange" />}
              >
                Explore Campus Pantry
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-surface-border pt-6 sm:max-w-md">
              <div>
                <p className="text-xl font-extrabold text-ink-primary">₹0</p>
                <p className="text-xs font-medium text-ink-muted">Delivery & Handling</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-ink-primary">2:30 AM</p>
                <p className="text-xs font-medium text-ink-muted">Hostel Pantry Hours</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-ink-primary">30 sec</p>
                <p className="text-xs font-medium text-ink-muted">QR Counter Pickup</p>
              </div>
            </div>
          </div>

          {/* Interactive Hero Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-surface-border bg-surface-canvas p-6 shadow-card">
              <div className="flex items-center justify-between border-b border-surface-border pb-4">
                <div>
                  <Badge variant="orange">Live Demo Pantry</Badge>
                  <h3 className="mt-2 text-lg font-bold text-ink-primary">
                    Vivekananda Hostel Pantry
                  </h3>
                  <p className="text-xs text-ink-muted">Ground Floor Lobby • Open till 2:30 AM</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-status-success-bg px-2.5 py-1 text-xs font-bold text-status-success">
                  ● Open
                </span>
              </div>

              <div className="my-5 flex flex-col items-center gap-3 rounded-2xl bg-white p-5 text-center border border-surface-border">
                <QrCodeView value="SCP:PANTRY:GBU-VIV-01" size={148} label="GBU-VIV-01" />
                <p className="text-xs font-medium text-ink-secondary">
                  Scan this pantry code or jump directly into the live student shopping demo
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => {
                    switchDemoRole('student');
                    navigate('/student/scan');
                  }}
                  leftIcon={<QrCode className="h-4 w-4" />}
                >
                  Try QR Scanner
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    switchDemoRole('admin');
                    navigate('/admin/overview');
                  }}
                >
                  Admin SaaS View
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-orange">
              Scan. Shop. Collect.
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-ink-primary sm:text-3xl">
              How Swiggy Campus Pantry Works
            </h2>
          </div>
          <p className="max-w-md text-sm text-ink-secondary">
            Zero waiting for outside gate delivery. Built specifically for verified university hostels.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Scan QR',
              desc: 'Scan the QR sticker at your hostel or library pantry counter to load real-time shelf inventory.',
              icon: QrCode,
            },
            {
              step: '02',
              title: 'Shop Essentials',
              desc: 'Browse noodles, cold coffee, snacks, and student bundles with instant student-only offers and ₹0 delivery fee.',
              icon: ShoppingBag,
            },
            {
              step: '03',
              title: 'Collect Instantly',
              desc: 'Pay digitally, receive a tamper-proof QR receipt, and show it to the pantry attendant for instant handover.',
              icon: Zap,
            },
          ].map(({ step, title, desc, icon: Icon }) => (
            <Card key={step} hover className="relative overflow-hidden p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-orange-light text-brand-orange">
                  <Icon className="h-6 w-6" />
                </div>
                <span className="text-2xl font-extrabold text-surface-border">{step}</span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-ink-primary">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Featured Student Bundles */}
      <section className="border-y border-surface-border bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-orange">
                Student Combos
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-ink-primary sm:text-3xl">
                Featured Student Bundles
              </h2>
            </div>
            <Button variant="outline" onClick={handleExplorePantry} rightIcon={<ArrowRight className="h-4 w-4" />}>
              View Full Catalogue
            </Button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {bundles.map((bundle) => (
              <Card key={bundle.id} hover padding="none" className="overflow-hidden flex flex-col">
                <div className="relative bg-surface-subtle p-3">
                  <img
                    src={bundle.imageUrl}
                    alt={bundle.name}
                    className="h-40 w-full rounded-xl object-contain"
                  />
                  <Badge variant="orange" className="absolute left-5 top-5">
                    Save {formatINR(bundle.mrp - bundle.sellingPrice)}
                  </Badge>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="text-base font-bold text-ink-primary">{bundle.name}</h3>
                  <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-ink-secondary">
                    {bundle.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-3">
                    <div>
                      <span className="text-lg font-extrabold text-ink-primary">
                        {formatINR(bundle.sellingPrice)}
                      </span>
                      <span className="ml-1.5 text-xs text-ink-muted line-through">
                        {formatINR(bundle.mrp)}
                      </span>
                    </div>
                    <Button size="sm" onClick={handleExplorePantry}>
                      Shop Bundle
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-orange">
            Built For Campus Life
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-ink-primary sm:text-3xl">
            Why Students & Universities Love Campus Pantry
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: IndianRupee,
              title: 'Always ₹0 Delivery Fee',
              desc: 'No surge fees, no small-cart penalties, and hostel-friendly MRP & bundle pricing.',
            },
            {
              icon: BadgeCheck,
              title: 'Verified Campus Exclusive',
              desc: 'Institutional email + Student ID verification keeps pantries exclusive to campus residents.',
            },
            {
              icon: Clock,
              title: 'Late-Night Availability',
              desc: 'Check live hostel stock before walking down at 1:30 AM during project deadlines.',
            },
            {
              icon: ShieldCheck,
              title: 'Tamper-Proof QR Receipts',
              desc: 'Single-use digital QR receipts ensure fast attendant verification and zero duplicate claims.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-orange-light text-brand-orange">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-ink-primary">{title}</h3>
              <p className="mt-1.5 text-sm text-ink-secondary">{desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-surface-border bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6">
          <div>
            <BrandLogo to="/" />
            <p className="mt-2 max-w-md text-xs text-ink-muted">
              Independent prototype demonstrating a proposed Swiggy Campus Pantry integration for Gautam Buddha University and partner campuses. All payments, verifications, and orders are simulated locally.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                switchDemoRole('student');
                navigate('/student/home');
              }}
            >
              Student Demo
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                switchDemoRole('attendant');
                navigate('/attendant/overview');
              }}
            >
              Attendant Demo
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                switchDemoRole('admin');
                navigate('/admin/overview');
              }}
            >
              Admin Demo
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
};
