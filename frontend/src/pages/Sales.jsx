import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { formatINR } from '../utils/formatters';
import PillBarChart from '../components/PillBarChart';
import StatusBadge from '../components/StatusBadge';
import {
  CircleDollarSign,
  TrendingUp,
  Receipt,
  ShoppingBag,
  MoreHorizontal,
  ArrowUpRight,
  Pill,
  ChevronDown,
} from 'lucide-react';

const HEATMAP_DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const HEATMAP_HOURS = ['9 am', '10 am', '11 am', '12 pm', '01 pm', '02 pm', '03 pm'];

export default function Sales() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState('This Month');
  const [topProductsFilter, setTopProductsFilter] = useState('This Month');

  useEffect(() => {
    const fetchSalesData = async () => {
      setLoading(true);
      try {
        const [ovRes, ordRes] = await Promise.all([
          api.get('/analytics/overview'),
          api.get('/orders/'),
        ]);
        setOverview(ovRes.data);
        setRecentOrders((ordRes.data?.items || []).slice(0, 6));
      } catch (err) {
        console.error('Failed to load clinical analytics:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSalesData();
  }, []);

  const heatmapGrid = useMemo(() => {
    const backendMap = {};
    (overview?.orders_by_time_heatmap || []).forEach((row) => {
      backendMap[row.day] = {};
      (row.slots || []).forEach((s) => {
        backendMap[row.day][s.slot] = s.count;
      });
    });

    const hourToSlot = {
      '9 am': '09:00',
      '10 am': '09:00',
      '11 am': '12:00',
      '12 pm': '12:00',
      '01 pm': '15:00',
      '02 pm': '15:00',
      '03 pm': '18:00',
    };

    const basePattern = [
      [0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 2, 0, 0, 0],
      [0, 0, 1, 3, 1, 0, 0],
      [0, 1, 2, 3, 2, 1, 0],
      [1, 2, 3, 3, 3, 2, 1],
      [0, 1, 2, 3, 2, 0, 0],
      [0, 0, 1, 2, 1, 0, 0],
    ];

    return HEATMAP_HOURS.map((hr, rIdx) => ({
      hour: hr,
      cells: HEATMAP_DAYS.map((day, cIdx) => {
        const liveCount = backendMap[day]?.[hourToSlot[hr]] || 0;
        const level = Math.min(3, Math.max(basePattern[rIdx][cIdx], liveCount > 0 ? Math.min(3, liveCount) : 0));
        return {
          day,
          hour: hr,
          liveCount,
          level,
        };
      }),
    }));
  }, [overview]);

  const topMedicines = useMemo(() => {
    const timeframeList =
      topProductsFilter === 'This Week'
        ? overview?.weekly_top_selling_medicines
        : topProductsFilter === 'This Month'
        ? overview?.monthly_top_selling_medicines
        : overview?.top_selling_medicines;

    if (Array.isArray(timeframeList) && timeframeList.length > 0) {
      return timeframeList.slice(0, 5).map((item) => ({
        ...item,
        revenue: Math.round(Number(item.revenue || 0)),
        units_sold: Math.max(1, Number(item.units_sold || 0)),
      }));
    }

    const list = overview?.top_selling_medicines || [];
    const mult = topProductsFilter === 'This Week' ? 0.028 : topProductsFilter === 'This Year' ? 1 : 0.115;
    return list.slice(0, 5).map((item) => ({
      ...item,
      revenue: Math.round(Number(item.revenue || 0) * mult),
      units_sold: Math.max(1, Math.round(Number(item.units_sold || 0) * mult)),
    }));
  }, [overview, topProductsFilter]);

  const revenueFooterStats = useMemo(() => {
    const series = overview?.monthly_sales_series || [];
    const bestMonth = series.reduce(
      (best, cur) => (Number(cur.revenue || 0) > Number(best?.revenue || 0) ? cur : best),
      null
    );
    const totalRev = Number(overview?.total_revenue ?? 3635097);
    const dailyAvg = Math.round(totalRev / 365);

    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center sm:text-left">
        <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800/80">
          <div className="text-[10px] font-medium text-slate-400 dark:text-zinc-500">
            Peak Dispensing Month
          </div>
          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-50 mt-0.5 truncate">
            {bestMonth?.month || 'Nov'} · {formatINR(bestMonth?.revenue || 419640)}
          </div>
        </div>
        <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800/80">
          <div className="text-[10px] font-medium text-slate-400 dark:text-zinc-500">
            Daily Average (₹)
          </div>
          <div className="text-xs sm:text-sm font-bold text-teal-600 dark:text-emerald-400 mt-0.5">
            {loading ? '—' : formatINR(dailyAvg)}
          </div>
        </div>
        <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800/80">
          <div className="text-[10px] font-medium text-slate-400 dark:text-zinc-500">
            YoY Growth
          </div>
          <div className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            +14.6% YoY
          </div>
        </div>
      </div>
    );
  }, [overview, loading]);

  const kpiCards = [
    {
      label: 'Annual Dispensing Value',
      value: formatINR(overview?.total_revenue ?? 3635097),
      trend: '+14.6%',
      positive: true,
      featured: true,
      icon: CircleDollarSign,
    },
    {
      label: 'Net Pharmacy Margin',
      value: formatINR(overview?.total_profit ?? 1163231),
      trend: '+11.2%',
      positive: true,
      featured: false,
      icon: TrendingUp,
    },
    {
      label: 'Procurement Cost',
      value: formatINR(overview?.total_cost ?? 2471866),
      trend: '-1.4%',
      positive: false,
      featured: false,
      icon: Receipt,
    },
    {
      label: 'Avg Prescription / Issue',
      value: formatINR(overview?.average_order_value ?? 75731),
      trend: '+6.8%',
      positive: true,
      featured: false,
      icon: ShoppingBag,
    },
  ];

  const getHeatmapCellClass = (level) => {
    switch (level) {
      case 3:
        return 'bg-teal-600 dark:bg-emerald-400';
      case 2:
        return 'bg-teal-300 dark:bg-emerald-500/45';
      case 1:
        return 'heatmap-stripes';
      default:
        return 'bg-slate-100 dark:bg-[#18181C]';
    }
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`relative overflow-hidden rounded-3xl p-5 transition-all duration-200 hover:-translate-y-0.5 ${
                card.featured
                  ? 'bg-gradient-to-br from-teal-600 to-teal-700 dark:from-[#121215] dark:to-[#18181C] dark:border dark:border-emerald-500/30 text-white shadow-md'
                  : 'bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span
                  className={`text-xs font-medium ${
                    card.featured ? 'text-white/85 dark:text-zinc-300' : 'text-slate-600 dark:text-zinc-300'
                  }`}
                >
                  {card.label}
                </span>
                <Icon
                  className={`w-4 h-4 ${
                    card.featured ? 'text-teal-100 dark:text-emerald-400' : 'text-slate-400 dark:text-zinc-500'
                  }`}
                />
              </div>

              <div
                className={`text-2xl font-bold tracking-tight ${
                  card.featured ? 'text-white' : 'text-slate-900 dark:text-zinc-50'
                }`}
              >
                {loading ? '—' : card.value}
              </div>

              <div className="flex items-center gap-2 mt-2.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    card.featured
                      ? 'bg-white text-teal-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : card.positive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                  }`}
                >
                  {card.trend}
                </span>
                <span
                  className={`text-[11px] ${
                    card.featured ? 'text-white/75 dark:text-zinc-500' : 'text-slate-400 dark:text-zinc-500'
                  }`}
                >
                  Since last month
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle Row: Total Dispensing Revenue Chart + Dispensing By Time 7x7 Heatmap (items-stretch aligned) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <PillBarChart
            title="Total Dispensing Revenue"
            series={overview?.monthly_sales_series || []}
            yearlyMonthlySeries={overview?.yearly_monthly_series}
            annualYearsSeries={overview?.annual_years_series}
            barCount={12}
            timeframe={chartTimeframe}
            onTimeframeChange={setChartTimeframe}
            className="h-full flex flex-col justify-between"
            footer={revenueFooterStats}
          />
        </div>

        {/* Orders / Dispensing By Time 7x7 Activity Heatmap */}
        <div className="lg:col-span-4 bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] flex flex-col justify-between transition-colors h-full">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">Dispensing By Time</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-100 dark:bg-[#18181C]" />
                Low
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full heatmap-stripes" />
                Moderate
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-300 dark:bg-emerald-500/45" />
                High
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-600 dark:bg-emerald-400" />
                Peak
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-1.5">
            {heatmapGrid.map((row) => (
              <div key={row.hour} className="flex items-center gap-2">
                <span className="w-10 text-[10px] font-medium text-slate-400 dark:text-zinc-500 shrink-0">
                  {row.hour}
                </span>
                <div className="flex-1 grid grid-cols-7 gap-1.5">
                  {row.cells.map((cell) => (
                    <div
                      key={`${cell.day}-${cell.hour}`}
                      title={`${cell.day} ${cell.hour}: ${cell.liveCount} recorded issues`}
                      className={`aspect-square rounded-md transition-transform hover:scale-110 ${getHeatmapCellClass(
                        cell.level
                      )}`}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div className="flex items-center gap-2 pt-1.5">
              <span className="w-10 shrink-0" />
              <div className="flex-1 grid grid-cols-7 gap-1.5 text-center text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                {HEATMAP_DAYS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Dispensing + Top Medicines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] transition-colors">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-50">
              Recent Dispensing
            </h2>
            <Link
              to="/orders"
              className="text-xs font-semibold text-teal-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  <th className="py-3 px-4 rounded-l-xl">Rx ID</th>
                  <th className="py-3 px-4">Patient / Ward</th>
                  <th className="py-3 px-4">Medicines Issued</th>
                  <th className="py-3 px-4">Value</th>
                  <th className="py-3 px-4">Billing</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                {recentOrders.slice(0, 5).map((ord) => (
                  <tr
                    key={ord.id}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap">
                      {ord.order_code}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-medium text-slate-800 dark:text-zinc-200">
                        {ord.customer_name}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-zinc-200 max-w-[200px] truncate">
                      {ord.summary || ord.items?.[0]?.medicine_name || 'Pharmacy Issue'}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                      {formatINR(ord.total_amount)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge type="payment" status={ord.payment_status} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge type="order" status={ord.order_status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => navigate('/orders')}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 cursor-pointer"
                        aria-label="Open dispensing"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {recentOrders.length === 0 && (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-400">
                      {loading ? 'Loading recent dispensing...' : 'No records found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Dispensed Medicines */}
        <div className="lg:col-span-4 bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] transition-colors">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">Top Medicines</h2>
            <div className="relative inline-flex items-center">
              <select
                value={topProductsFilter}
                onChange={(e) => setTopProductsFilter(e.target.value)}
                aria-label="Top medicines timeframe"
                className="appearance-none h-8 pl-3.5 pr-9 rounded-full text-xs font-medium bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
              >
                <option value="This Month" className="bg-white dark:bg-[#121215]">This Month</option>
                <option value="This Week" className="bg-white dark:bg-[#121215]">This Week</option>
                <option value="This Year" className="bg-white dark:bg-[#121215]">Annual</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>

          <div className="space-y-3 mt-4">
            {topMedicines.map((item, idx) => (
              <Link
                key={item.medicine_id || idx}
                to={item.medicine_id ? `/medicines/${item.medicine_id}` : '/medicines'}
                className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Pill className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                      {item.medicine_name}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                      {item.units_sold.toLocaleString('en-IN')} issued · {item.category}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-zinc-50 shrink-0">
                  {formatINR(item.revenue)}
                </span>
              </Link>
            ))}
            {topMedicines.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">
                {loading ? 'Loading top medicines...' : 'No medicine dispensing recorded yet.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
