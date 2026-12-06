import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/common/Button';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  return <main className="flex min-h-screen flex-col bg-surface-canvas">
    <header className="border-b border-surface-border bg-white px-4 py-3.5 sm:px-6">
      <div className="mx-auto max-w-6xl"><BrandLogo to="/" /></div>
    </header>
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 py-16 text-center">
      <p className="text-sm font-bold uppercase tracking-wider text-brand-orange-hover">Page not found</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-primary">We could not find that page</h1>
      <p className="mt-3 text-base leading-7 text-ink-secondary">The link may be outdated, or the address may have been typed incorrectly.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button onClick={() => navigate(-1)} variant="outline">Go back</Button>
        <Link to="/" className="inline-flex min-h-12 items-center justify-center rounded-control bg-brand-orange-strong px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-brand-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange-strong">Return to home</Link>
      </div>
    </section>
  </main>;
};
