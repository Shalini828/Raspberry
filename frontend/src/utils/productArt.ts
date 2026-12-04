import { ProductCategory } from '@/types';

interface ArtStyle {
  bg: string;
  accent: string;
  badge: string;
  emoji: string;
}

const CATEGORY_STYLE: Record<ProductCategory, ArtStyle> = {
  'Instant noodles': { bg: '#FFF4D6', accent: '#EAB308', badge: '#B45309', emoji: '🍜' },
  'Snacks and biscuits': { bg: '#FFE8D6', accent: '#FC8019', badge: '#C2410C', emoji: '🥨' },
  Beverages: { bg: '#E0F2FE', accent: '#0284C7', badge: '#0369A1', emoji: '🥤' },
  'Dairy and breakfast': { bg: '#ECFDF5', accent: '#10B981', badge: '#047857', emoji: '🥛' },
  Chocolates: { bg: '#F3E8FF', accent: '#7C3AED', badge: '#5B21B6', emoji: '🍫' },
  'Healthy snacks': { bg: '#DCFCE7', accent: '#16A34A', badge: '#15803D', emoji: '🥜' },
  'Student bundles': { bg: '#FFF0E5', accent: '#FC8019', badge: '#9A3412', emoji: '🎒' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function createProductArt(
  label: string,
  sublabel: string,
  category: ProductCategory,
  customEmoji?: string,
  accentOverride?: string
): string {
  const style = CATEGORY_STYLE[category];
  const accent = accentOverride || style.accent;
  const emoji = customEmoji || style.emoji;
  const safeLabel = escapeXml(label.slice(0, 18));
  const safeSub = escapeXml(sublabel.slice(0, 22));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
    <rect width="320" height="240" rx="20" fill="${style.bg}"/>
    <circle cx="275" cy="40" r="52" fill="${accent}" fill-opacity="0.14"/>
    <circle cx="42" cy="205" r="46" fill="${accent}" fill-opacity="0.12"/>
    <rect x="78" y="34" width="164" height="122" rx="22" fill="#FFFFFF" stroke="${accent}" stroke-opacity="0.22" stroke-width="2"/>
    <text x="160" y="106" text-anchor="middle" font-size="58">${emoji}</text>
    <rect x="34" y="170" width="252" height="46" rx="12" fill="#FFFFFF" fill-opacity="0.92"/>
    <text x="160" y="191" text-anchor="middle" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="#1C1C1E">${safeLabel}</text>
    <text x="160" y="208" text-anchor="middle" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="${style.badge}">${safeSub}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
