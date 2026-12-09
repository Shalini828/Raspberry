import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { RefreshCw } from 'lucide-react';
import { DAILY_SALES_SERIES, MONTHLY_SALES_SERIES } from '@/data/mockData';
import { adminService } from '@/services/adminService';
import { useAppStore } from '@/store/useAppStore';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { formatDateTime, formatINR } from '@/utils/format';
import { isApiMode, normalizeApiError } from '@/services/apiClient';
import {
  AnalyticsDateFilter,
  analyticsApi,
  DailySalesDto,
  ExpiredBatchDto,
  InventoryAnalyticsPageDto,
  NearExpiryItemDto,
  OfferUsageReportDto,
  PantrySalesDto,
  ProductSalesDto,
  VerificationStatsDto,
  WasteReportDto,
} from '@/services/api/analyticsApi';

interface SectionState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

function initialSection<T>(): SectionState<T> {
  return { data: null, loading: false, error: null };
}

const EMPTY_DESCRIPTION = 'There is no data for the selected filters.';

function SectionFeedback<T>({
  state,
  empty,
  children,
}: {
  state: SectionState<T>;
  empty: boolean;
  children: React.ReactNode;
}) {
  if (state.loading && state.data === null) return <LoadingSpinner label="Loading analytics..." />;
  if (state.error) {
    return (
      <div role="alert" className="rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
        {state.error}
      </div>
    );
  }
  if (empty) {
    return <EmptyState title="No analytics data" description={EMPTY_DESCRIPTION} />;
  }
  return (
    <>
      {state.loading && <p role="status" className="mb-2 text-xs text-ink-muted">Refreshing this report…</p>}
      {children}
    </>
  );
}

function dateLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(parsed);
}

function expiredBatchLabel(batch: ExpiredBatchDto) {
  return `${batch.product_name} · ${batch.pantry_name}`;
}

const AnalyticsTable: React.FC<{ children: React.ReactNode; label: string }> = ({ children, label }) => (
  <div className="overflow-x-auto">
    <table className="data-table min-w-full" aria-label={label}>{children}</table>
  </div>
);

export const AdminAnalyticsPage: React.FC = () => {
  const apiMode = isApiMode();
  const [granularity, setGranularity] = useState<'daily' | 'monthly'>('daily');
  const pantries = useAppStore((s) => s.pantries);
  const products = useAppStore((s) => s.products);
  const orders = useAppStore((s) => s.orders);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedDates, setAppliedDates] = useState<AnalyticsDateFilter>({});
  const [topPantryId, setTopPantryId] = useState('');
  const [daily, setDaily] = useState<SectionState<DailySalesDto[]>>(initialSection);
  const [byPantry, setByPantry] = useState<SectionState<PantrySalesDto[]>>(initialSection);
  const [topProducts, setTopProducts] = useState<SectionState<ProductSalesDto[]>>(initialSection);
  const [nearExpiry, setNearExpiry] = useState<SectionState<InventoryAnalyticsPageDto<NearExpiryItemDto>>>(initialSection);
  const [waste, setWaste] = useState<SectionState<WasteReportDto>>(initialSection);
  const [offerUsage, setOfferUsage] = useState<SectionState<OfferUsageReportDto>>(initialSection);
  const [verifications, setVerifications] = useState<SectionState<VerificationStatsDto>>(initialSection);
  const [nearExpiryPage, setNearExpiryPage] = useState(1);
  const [wastePage, setWastePage] = useState(1);
  const requestId = useRef(0);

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

  const loadSection = useCallback(async <T,>(
    setter: React.Dispatch<React.SetStateAction<SectionState<T>>>,
    request: () => Promise<T>,
    currentRequestId: number
  ) => {
    setter((state) => ({ ...state, loading: true, error: null }));
    try {
      const data = await request();
      if (requestId.current === currentRequestId) {
        setter({ data, loading: false, error: null });
      }
    } catch (error) {
      if (requestId.current === currentRequestId) {
        setter((state) => ({ ...state, loading: false, error: normalizeApiError(error).message }));
      }
    }
  }, []);

  const refreshDashboard = useCallback((
    dates: AnalyticsDateFilter,
    pantryId: string,
    pageNear: number,
    pageWaste: number
  ) => {
    const currentRequestId = ++requestId.current;
    void loadSection(setDaily, () => analyticsApi.dailySales(dates), currentRequestId);
    void loadSection(setByPantry, () => analyticsApi.salesByPantry(dates), currentRequestId);
    void loadSection(setTopProducts, () => analyticsApi.topProducts({
      ...dates,
      ...(pantryId ? { pantry_id: Number(pantryId) } : {}),
      limit: 20,
    }), currentRequestId);
    void loadSection(setNearExpiry, () => analyticsApi.nearExpiry(pageNear, 50), currentRequestId);
    void loadSection(setWaste, () => analyticsApi.waste(pageWaste, 50), currentRequestId);
    void loadSection(setOfferUsage, () => analyticsApi.offerUsage(), currentRequestId);
    void loadSection(setVerifications, () => analyticsApi.verifications(), currentRequestId);
  }, [loadSection]);

  useEffect(() => {
    if (apiMode) refreshDashboard(appliedDates, topPantryId, nearExpiryPage, wastePage);
    return () => {
      requestId.current += 1;
    };
  }, [apiMode, appliedDates, nearExpiryPage, refreshDashboard, topPantryId, wastePage]);

  const handleDateFilter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (startDate && endDate && startDate > endDate) return;
    setAppliedDates({
      ...(startDate ? { start_date: startDate } : {}),
      ...(endDate ? { end_date: endDate } : {}),
    });
  };

  const refreshCurrent = () => refreshDashboard(appliedDates, topPantryId, nearExpiryPage, wastePage);
  const loadingAny = [daily, byPantry, topProducts, nearExpiry, waste, offerUsage, verifications]
    .some((section) => section.loading);

  if (apiMode) {
    const dailyData = daily.data ?? [];
    const dailyChartData = dailyData.map((item) => ({
      ...item,
      total_paid_sales: Number(item.total_paid_sales),
    }));
    const pantryData = byPantry.data ?? [];
    const pantryChartData = pantryData.map((item) => ({
      ...item,
      total_paid_sales: Number(item.total_paid_sales),
    }));
    const productData = topProducts.data ?? [];
    const nearItems = nearExpiry.data?.items ?? [];
    const wasteData = waste.data;
    const expiredBatches = wasteData?.expired_batches ?? [];
    const wasteTransactions = wasteData?.wastage_transactions ?? [];
    const dateError = Boolean(startDate && endDate && startDate > endDate);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-ink-primary">Sales & Pantry Analytics</h2>
            <p className="text-sm text-ink-secondary">Live reports scoped to your assigned universities.</p>
          </div>
          <Button
            variant="outline"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={refreshCurrent}
            disabled={loadingAny}
            isLoading={loadingAny}
          >
            Refresh dashboard
          </Button>
        </div>

        <Card className="space-y-3 p-4">
          <form onSubmit={handleDateFilter} className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span className="block">Start date</span>
              <input
                type="date"
                aria-label="Start date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.target.value)}
                className="min-h-11 rounded-control border border-surface-border bg-white px-3 text-sm text-ink-primary"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-ink-secondary">
              <span className="block">End date</span>
              <input
                type="date"
                aria-label="End date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
                className="min-h-11 rounded-control border border-surface-border bg-white px-3 text-sm text-ink-primary"
              />
            </label>
            <Button type="submit" disabled={dateError}>Apply sales filters</Button>
            {dateError && <p role="alert" className="text-sm text-status-danger">Start date must be on or before end date.</p>}
          </form>
          <p className="text-xs text-ink-muted">
            Date filters apply to daily sales, pantry sales, and top products. Inventory, offers, and verification reports do not support date filters.
          </p>
        </Card>

        <div className="grid min-w-0 gap-6 lg:grid-cols-2">
          <Card className="min-w-0 overflow-hidden p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink-primary">Daily sales</h3>
            <p className="mb-4 text-xs text-ink-muted">Paid sales revenue by date, with paid order count.</p>
            <SectionFeedback state={daily} empty={dailyData.length === 0}>
              <p className="mb-2 text-sm font-bold text-ink-primary">
                Returned-period total: {formatINR(dailyData.reduce((sum, item) => sum + Number(item.total_paid_sales), 0))}
              </p>
              <div className="h-72 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                    <XAxis dataKey="date" tickFormatter={dateLabel} tick={{ fontSize: 10, fill: '#7A7A85' }} minTickGap={12} />
                    <YAxis yAxisId="sales" width={48} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                    <YAxis yAxisId="orders" orientation="right" width={32} allowDecimals={false} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                    <Tooltip
                      labelFormatter={(value) => String(value)}
                      formatter={(value: number, name: string) => [
                        name === 'total_paid_sales' ? formatINR(value) : value,
                        name === 'total_paid_sales' ? 'Paid sales' : 'Paid orders',
                      ]}
                      wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                    />
                    <Line yAxisId="sales" type="monotone" dataKey="total_paid_sales" name="total_paid_sales" stroke="#FC8019" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line yAxisId="orders" type="monotone" dataKey="paid_orders" name="paid_orders" stroke="#1C1C1E" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionFeedback>
          </Card>

          <Card className="min-w-0 overflow-hidden p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink-primary">Sales by pantry</h3>
            <p className="mb-4 text-xs text-ink-muted">Paid sales revenue returned for each assigned-campus pantry.</p>
            <SectionFeedback state={byPantry} empty={pantryData.length === 0}>
              <div className="h-72 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pantryChartData} margin={{ bottom: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                    <XAxis dataKey="pantry_name" interval={0} angle={-20} textAnchor="end" height={58} tick={{ fontSize: 9, fill: '#1C1C1E' }} />
                    <YAxis width={48} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                    <Tooltip formatter={(value: number) => [formatINR(value), 'Paid sales']} wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                    <Bar dataKey="total_paid_sales" name="Paid sales" fill="#1C1C1E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-ink-muted">Each entry also reports paid orders and average order value.</p>
              <AnalyticsTable label="Sales by pantry details">
                <thead><tr><th scope="col">Pantry</th><th scope="col">Paid orders</th><th scope="col">Average order value</th></tr></thead>
                <tbody>{pantryData.map((item) => (
                  <tr key={item.pantry_id}>
                    <td className="px-4 py-3 font-semibold">{item.pantry_name}</td>
                    <td className="px-4 py-3">{item.paid_orders}</td>
                    <td className="px-4 py-3">{formatINR(Number(item.average_order_value))}</td>
                  </tr>
                ))}</tbody>
              </AnalyticsTable>
            </SectionFeedback>
          </Card>

          <Card className="min-w-0 overflow-hidden p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink-primary">Top products</h3>
            <p className="mb-4 text-xs text-ink-muted">Ranked by quantity sold; gross item sales exclude order-level discounts.</p>
            <SectionFeedback state={topProducts} empty={productData.length === 0}>
              <div className="mb-3 max-w-xs">
                <label className="block space-y-1 text-xs font-semibold text-ink-secondary">
                  <span>Pantry filter (optional)</span>
                  <select
                    aria-label="Top products pantry filter"
                    value={topPantryId}
                    onChange={(event) => setTopPantryId(event.target.value)}
                    className="min-h-11 w-full rounded-control border border-surface-border bg-white px-3 text-sm text-ink-primary"
                  >
                    <option value="">All assigned pantries</option>
                    {pantries.map((pantry) => <option key={pantry.id} value={pantry.id}>{pantry.name}</option>)}
                  </select>
                </label>
              </div>
              <AnalyticsTable label="Top products ranked by quantity sold">
                <thead><tr><th scope="col">Rank</th><th scope="col">Product</th><th scope="col">Units sold</th><th scope="col">Gross item sales</th></tr></thead>
                <tbody>
                  {productData.map((item, index) => (
                    <tr key={item.product_id}>
                      <td className="px-4 py-3 font-mono">{index + 1}</td>
                      <td className="px-4 py-3 font-semibold">{item.product_name}</td>
                      <td className="px-4 py-3">{item.total_quantity_sold}</td>
                      <td className="px-4 py-3">{formatINR(Number(item.gross_item_sales))}</td>
                    </tr>
                  ))}
                </tbody>
              </AnalyticsTable>
            </SectionFeedback>
          </Card>

          <Card className="min-w-0 overflow-hidden p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink-primary">Near-expiry inventory</h3>
            <p className="mb-4 text-xs text-ink-muted">Recorded batch quantities and expiry days; reservations are not allocated by batch.</p>
            <SectionFeedback state={nearExpiry} empty={nearItems.length === 0}>
              <AnalyticsTable label="Near-expiry inventory">
                <thead><tr><th scope="col">Product</th><th scope="col">Pantry</th><th scope="col">Batch quantity</th><th scope="col">Expiry</th><th scope="col">Days</th></tr></thead>
                <tbody>
                  {nearItems.map((item) => (
                    <tr key={item.batch_id}>
                      <td className="px-4 py-3 font-semibold">{item.product_name}</td>
                      <td className="px-4 py-3">{item.pantry_name}</td>
                      <td className="px-4 py-3">{item.recorded_batch_quantity}</td>
                      <td className="px-4 py-3">{formatDateTime(item.expiry_date)}</td>
                      <td className="px-4 py-3">{item.days_remaining}</td>
                    </tr>
                  ))}
                </tbody>
              </AnalyticsTable>
            </SectionFeedback>
            <PageControls page={nearExpiry.data?.page ?? nearExpiryPage} pageSize={nearExpiry.data?.page_size ?? 50} total={nearExpiry.data?.total ?? 0} onChange={setNearExpiryPage} loading={nearExpiry.loading} />
          </Card>

          <Card className="min-w-0 overflow-hidden p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink-primary">Waste analytics</h3>
            <p className="mb-4 text-xs text-ink-muted">Expired stock batches and recorded damage/expiry transactions are distinct measures.</p>
            <SectionFeedback state={waste} empty={!expiredBatches.length && !wasteTransactions.length}>
              <div className="space-y-5">
                <div>
                  <h4 className="mb-2 text-sm font-bold text-ink-primary">Expired batches ({wasteData?.expired_batch_total ?? 0})</h4>
                  {expiredBatches.length ? (
                    <AnalyticsTable label="Expired inventory batches">
                      <thead><tr><th scope="col">Product / pantry</th><th scope="col">Recorded quantity</th><th scope="col">Expiry</th></tr></thead>
                      <tbody>{expiredBatches.map((batch) => (
                        <tr key={batch.batch_id}>
                          <td className="px-4 py-3 font-semibold">{expiredBatchLabel(batch)}</td>
                          <td className="px-4 py-3">{batch.recorded_batch_quantity}</td>
                          <td className="px-4 py-3">{formatDateTime(batch.expiry_date)}</td>
                        </tr>
                      ))}</tbody>
                    </AnalyticsTable>
                  ) : <p className="text-xs text-ink-muted">No expired batches in this page.</p>}
                </div>
                <div>
                  <h4 className="mb-2 text-sm font-bold text-ink-primary">Recorded waste transactions ({wasteData?.wastage_transaction_total ?? 0})</h4>
                  {wasteTransactions.length ? (
                    <AnalyticsTable label="Recorded waste transactions">
                      <thead><tr><th scope="col">Product / pantry</th><th scope="col">Type</th><th scope="col">Quantity</th><th scope="col">Date / reason</th></tr></thead>
                      <tbody>{wasteTransactions.map((transaction) => (
                        <tr key={transaction.transaction_id}>
                          <td className="px-4 py-3 font-semibold">{transaction.product_name} · {transaction.pantry_name}</td>
                          <td className="px-4 py-3">{transaction.waste_type}</td>
                          <td className="px-4 py-3">{transaction.quantity}</td>
                          <td className="px-4 py-3">{transaction.wastage_date ? formatDateTime(transaction.wastage_date) : '—'}{transaction.reason ? ` · ${transaction.reason}` : ''}</td>
                        </tr>
                      ))}</tbody>
                    </AnalyticsTable>
                  ) : <p className="text-xs text-ink-muted">No recorded waste transactions in this page.</p>}
                </div>
              </div>
            </SectionFeedback>
            <PageControls page={wasteData?.page ?? wastePage} pageSize={wasteData?.page_size ?? 50} total={Math.max(wasteData?.expired_batch_total ?? 0, wasteData?.wastage_transaction_total ?? 0)} onChange={setWastePage} loading={waste.loading} />
          </Card>

          <Card className="min-w-0 overflow-hidden p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink-primary">Offer usage</h3>
            <p className="mb-4 text-xs text-ink-muted">Offers are listed, but the backend cannot attribute redemptions or discounts.</p>
            {offerUsage.data?.limitation && <p className="mb-3 rounded-control bg-status-warning-bg px-3 py-2 text-xs text-ink-secondary">{offerUsage.data.limitation}</p>}
            <SectionFeedback state={offerUsage} empty={offerUsage.data?.items.length === 0}>
              <AnalyticsTable label="Offer usage availability">
                <thead><tr><th scope="col">Offer</th><th scope="col">Recorded uses</th><th scope="col">Attributed discount</th></tr></thead>
                <tbody>{offerUsage.data?.items.map((item) => (
                  <tr key={item.offer_id}>
                    <td className="px-4 py-3 font-semibold">{item.offer_name}</td>
                    <td className="px-4 py-3">{item.uses ?? 'Unavailable'}</td>
                    <td className="px-4 py-3">{item.discount_amount === null ? 'Unavailable' : formatINR(Number(item.discount_amount))}</td>
                  </tr>
                ))}</tbody>
              </AnalyticsTable>
            </SectionFeedback>
          </Card>

          <Card className="min-w-0 overflow-hidden p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink-primary">Verification analytics</h3>
            <p className="mb-4 text-xs text-ink-muted">Email verification counts are separate from supplementary ID-card document review statistics.</p>
            <SectionFeedback state={verifications} empty={!verifications.loading && verifications.data === null}>
              {verifications.data && (
                <div className="space-y-5">
                  <div>
                    <h4 className="mb-2 text-sm font-bold text-ink-primary">Student registration and email</h4>
                    <StatsGrid values={[
                      ['Registered students', verifications.data.total_registered_students],
                      ['Email verified', verifications.data.email_verified_students],
                      ['Not email verified', verifications.data.unverified_students],
                    ]} />
                  </div>
                  <div>
                    <h4 className="mb-2 text-sm font-bold text-ink-primary">Supplementary document statistics</h4>
                    <p className="mb-2 text-xs text-ink-muted">These counts are not the ID-card verification queue count.</p>
                    <StatsGrid values={[
                      ['Pending supplementary reviews', verifications.data.pending_supplementary_reviews],
                      ['Approved supplementary documents', verifications.data.approved_supplementary_documents],
                      ['Rejected supplementary documents', verifications.data.rejected_supplementary_documents],
                    ]} />
                  </div>
                </div>
              )}
            </SectionFeedback>
          </Card>
        </div>
      </div>
    );
  }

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
          <button type="button" aria-pressed={granularity === 'daily'} onClick={() => setGranularity('daily')} className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${granularity === 'daily' ? 'bg-brand-orange-strong text-white' : 'text-ink-secondary hover:text-ink-primary'}`}>
            Daily (This Week)
          </button>
          <button type="button" aria-pressed={granularity === 'monthly'} onClick={() => setGranularity('monthly')} className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${granularity === 'monthly' ? 'bg-brand-orange-strong text-white' : 'text-ink-secondary hover:text-ink-primary'}`}>
            Monthly (6 Months)
          </button>
        </div>
      </div>
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">{granularity === 'daily' ? 'Daily Sales Revenue (₹)' : 'Monthly Sales Revenue (₹)'}</h3>
          <p className="mb-4 text-xs text-ink-muted">Mock baseline + live order trend</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesSeries}>
                <defs><linearGradient id="orangeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#FC8019" stopOpacity={0.35} /><stop offset="95%" stopColor="#FC8019" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis dataKey={granularity === 'daily' ? 'date' : 'month'} tick={{ fontSize: 10, fill: '#7A7A85' }} minTickGap={8} />
                <YAxis width={42} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                <Tooltip formatter={(value: number) => [formatINR(value), 'Sales']} wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                <Area type="monotone" dataKey="sales" stroke="#FC8019" strokeWidth={2.5} fill="url(#orangeFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">Transaction Volume Trends</h3>
          <p className="mb-4 text-xs text-ink-muted">Completed student pickups over time</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis dataKey={granularity === 'daily' ? 'date' : 'month'} tick={{ fontSize: 10, fill: '#7A7A85' }} minTickGap={8} />
                <YAxis width={42} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                <Tooltip wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                <Line type="monotone" dataKey="orders" stroke="#1C1C1E" strokeWidth={2.5} dot={{ r: 4, fill: '#FC8019' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">Best-Selling Products & Bundles</h3>
          <p className="mb-4 text-xs text-ink-muted">Units sold across live orders</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bestSelling} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#7A7A85' }} />
                <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 9, fill: '#1C1C1E' }} />
                <Tooltip wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                <Bar dataKey="units" fill="#FC8019" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="min-w-0 overflow-hidden p-5">
          <h3 className="text-base font-extrabold text-ink-primary">Pantry-Wise Revenue Performance</h3>
          <p className="mb-4 text-xs text-ink-muted">Comparison across campus locations</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pantryPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3DC" />
                <XAxis dataKey="name" interval={0} angle={-20} textAnchor="end" height={58} tick={{ fontSize: 9, fill: '#7A7A85' }} />
                <YAxis width={42} tick={{ fontSize: 10, fill: '#7A7A85' }} />
                <Tooltip formatter={(value: number) => [formatINR(value), 'Revenue']} wrapperStyle={{ maxWidth: 'min(13rem, calc(100vw - 3rem))', whiteSpace: 'normal', overflowWrap: 'anywhere' }} />
                <Bar dataKey="revenue" fill="#1C1C1E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};

const PageControls: React.FC<{
  page: number;
  pageSize: number;
  total: number;
  loading: boolean;
  onChange: (page: number) => void;
}> = ({ page, pageSize, total, loading, onChange }) => {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <p className="text-xs text-ink-muted">Page {page} of {lastPage} · {total} records</p>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={loading || page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
        <Button size="sm" variant="outline" disabled={loading || page >= lastPage} onClick={() => onChange(page + 1)}>Next</Button>
      </div>
    </div>
  );
};

const StatsGrid: React.FC<{ values: [string, number][] }> = ({ values }) => (
  <div className="grid gap-3 sm:grid-cols-3">
    {values.map(([label, value]) => (
      <div key={label} className="rounded-control border border-surface-border bg-surface-subtle p-3">
        <p className="text-xs text-ink-secondary">{label}</p>
        <p className="mt-1 text-2xl font-extrabold text-ink-primary">{value}</p>
      </div>
    ))}
  </div>
);
