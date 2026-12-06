import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DAILY_SALES_SERIES, MONTHLY_SALES_SERIES } from '@/data/mockData';
import { adminService } from '@/services/adminService';
import { useAppStore } from '@/store/useAppStore';
import { Card } from '@/components/common/Card';
import { formatINR } from '@/utils/format';

export const AdminAnalyticsPage: React.FC = () => {
  const [granularity, setGranularity] = useState<'daily' | 'monthly'>('daily');
  const pantries = useAppStore((s) => s.pantries);
  const products = useAppStore((s) => s.products);
  const orders = useAppStore((s) => s.orders);

  const salesSeries =
    granularity === 'daily' ? DAILY_SALES_SERIES : MONTHLY_SALES_SERIES;

  const pantryPerformance = useMemo(
    () => adminService.computePantryPerformance(pantries, orders),
    [pantries, orders]
  );

  const bestSelling = useMemo(
    () => adminService.computeBestSellingProducts(products, orders),
    [products, orders]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary">Sales & Pantry Analytics</h2>
          <p className="text-sm text-ink-secondary">
            Daily/monthly revenue, transaction velocity, top products, and pantry-wise breakdown
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-surface-border bg-white p-1">
          <button
            type="button"
            aria-pressed={granularity === 'daily'}
            onClick={() => setGranularity('daily')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              granularity === 'daily'
                ? 'bg-brand-orange-strong text-white'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Daily (This Week)
          </button>
          <button
            type="button"
            aria-pressed={granularity === 'monthly'}
            onClick={() => setGranularity('monthly')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              granularity === 'monthly'
                ? 'bg-brand-orange-strong text-white'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Monthly (6 Months)
          </button>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        {/* Sales Revenue Chart */}
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">
            {granularity === 'daily' ? 'Daily Sales Revenue (₹)' : 'Monthly Sales Revenue (₹)'}
          </h3>
          <p className="mb-4 text-xs text-ink-muted">Mock baseline + live order trend</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesSeries}>
                <defs>
                  <linearGradient id="orangeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FC8019" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#FC8019" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis
                  dataKey={granularity === 'daily' ? 'date' : 'month'}
                  tick={{ fontSize: 10, fill: '#7A7A85' }}
                  minTickGap={8}
                />
                <YAxis width={42} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                <Tooltip
                  formatter={(value: number) => [formatINR(value), 'Sales']}
                  wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#FC8019"
                  strokeWidth={2.5}
                  fill="url(#orangeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Transaction Trends */}
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">
            Transaction Volume Trends
          </h3>
          <p className="mb-4 text-xs text-ink-muted">Completed student pickups over time</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis
                  dataKey={granularity === 'daily' ? 'date' : 'month'}
                  tick={{ fontSize: 10, fill: '#7A7A85' }}
                  minTickGap={8}
                />
                <YAxis width={42} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                <Tooltip wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                <Line
                  type="monotone"
                  dataKey="orders"
                  stroke="#1C1C1E"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#FC8019' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Best-Selling Products */}
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">
            Best-Selling Products & Bundles
          </h3>
          <p className="mb-4 text-xs text-ink-muted">Units sold across live orders</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bestSelling} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#7A7A85' }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={90}
                  tick={{ fontSize: 9, fill: '#1C1C1E' }}
                />
                <Tooltip wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                <Bar dataKey="units" fill="#FC8019" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Pantry-wise Performance */}
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">
            Pantry-Wise Revenue Performance
          </h3>
          <p className="mb-4 text-xs text-ink-muted">Comparison across campus locations</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pantryPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis dataKey="name" interval={0} angle={-20} textAnchor="end" height={58} tick={{ fontSize: 9, fill: '#7A7A85' }} />
                <YAxis width={42} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                <Tooltip formatter={(v: number) => [formatINR(v), 'Revenue']} wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                <Bar dataKey="revenue" fill="#1C1C1E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};
