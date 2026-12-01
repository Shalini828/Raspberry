import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LandingPage } from './LandingPage';

const renderLanding = () => render(
  <MemoryRouter initialEntries={['/']}>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<div>Authentication</div>} />
    </Routes>
  </MemoryRouter>,
);

describe('LandingPage', () => {
  it('presents the product story without public demo controls or catalogue items', () => {
    renderLanding();

    expect(screen.getByRole('heading', { name: /your campus\. your pantry\.\s*your convenience\./i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How It Works' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Everyday Essentials, Closer to You.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Find Your Campus Pantry' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Shop What You Need' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Collect and Go' })).toBeInTheDocument();
    expect(screen.getByText('CAMPUS SHOPPING, MADE SIMPLE')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Make Campus Shopping Simpler.' })).toBeInTheDocument();
    expect(screen.getByText('Zero Delivery Charges')).toBeInTheDocument();
    expect(screen.getByText('Campus-Exclusive Access')).toBeInTheDocument();
    expect(screen.getByText('Pantry Stock Visibility')).toBeInTheDocument();
    expect(screen.getByText('Quick Counter Collection')).toBeInTheDocument();
    expect(screen.queryByText(/demo role|live demo pantry|try qr scanner|admin saas view|featured student bundles|view full catalogue|shop bundle|prototype/i)).not.toBeInTheDocument();
    expect(document.querySelectorAll('img')).toHaveLength(0);
  });

  it('routes Get Started and Sign In to the existing authentication flow', () => {
    renderLanding();

    fireEvent.click(screen.getAllByRole('button', { name: /get started/i })[0]);
    expect(screen.getByText('Authentication')).toBeInTheDocument();
  });

  it('provides section navigation and an accessible mobile menu', () => {
    renderLanding();

    expect(screen.getAllByRole('link', { name: 'How It Works', hidden: true }).some((link) => link.getAttribute('href') === '#how-it-works')).toBe(true);
    expect(document.getElementById('how-it-works')).toBeInTheDocument();
    const menuButton = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(document.getElementById('mobile-navigation')).toHaveClass('hidden');
    fireEvent.click(menuButton);
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('mobile-navigation')).toHaveClass('block');
  });
});
