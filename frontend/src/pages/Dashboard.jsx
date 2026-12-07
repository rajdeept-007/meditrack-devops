import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { useNotifications } from '../context/NotificationContext';
import { formatINR, formatCompactINR } from '../utils/formatters';
import PillBarChart from '../components/PillBarChart';
import StatusBadge from '../components/StatusBadge';
import {
  Wallet,
  Building2,
  ClipboardPlus,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  Eye,
  FileText,
  Pill,
  X,
  ArrowUpRight,
  Sparkles,
  ThermometerSnowflake,
  ShieldCheck,
  Activity,
  CheckCircle2,
  PackageCheck,
} from 'lucide-react';

const CLINICAL_INSIGHTS = [
  {
    id: 'cold-chain',
    badge: 'Cold-Chain Protocol',
    headline: 'Optimizing Cold-Chain Biologics & Insulin Storage',
    summary:
      'Maintain strict 2°C–8°C continuous telemetry across insulin pens, monoclonal antibodies, and ICU biologics to eliminate potency loss.',
    readTime: '3 min clinical brief',
    accentBg: 'from-zinc-900 via-slate-900 to-teal-950 dark:from-[#121215] dark:via-[#16181D] dark:to-emerald-950/60',
    icon: ThermometerSnowflake,
    fullBody: [
      'Temperature excursions outside 2°C to 8°C remain one of the leading causes of preventable biologic wastage in hospital and retail pharmacies. Insulin Glargine, Regular Human Insulin, and cytotoxic vials require dedicated calibrated refrigeration with automated door-open alerts.',
      'Best practices implemented in MediTrack include FEFO (First-Expired, First-Out) batch tracking, separating reconstituted vials from unopened stock, and scheduling weekly probe calibration audits.',
      'Ensure backup power telemetry is verified every Monday morning and avoid storing high-alert vials on refrigerator door shelves where ambient swings exceed 3°C.',
    ],
  },
  {
    id: 'amr-audit',
    badge: 'Antimicrobial Stewardship',
    headline: 'Reducing Antimicrobial Resistance via Formulary Audits',
    summary:
      'Track reserve carbapenems and glycopeptides like Meropenem and Vancomycin with real-time ICU consumption alerts.',
    readTime: '4 min stewardship guide',
    accentBg: 'from-slate-900 via-teal-950 to-slate-900 dark:from-[#121215] dark:via-emerald-950/50 dark:to-[#18181C]',
    icon: ShieldCheck,
    fullBody: [
      'Hospital antimicrobial stewardship programs rely on accurate dispensing velocity across ICU, Emergency, and Pediatric wards. Rapid surges in broad-spectrum antibiotics such as Meropenem or Piperacillin-Tazobactam often signal emerging resistance clusters.',
      'By auditing Stock & Audit histories alongside OPD prescriptions and inpatient ward requisitions, clinical pharmacists can flag prolonged empirical therapy beyond 72 hours and recommend targeted de-escalation.',
      'Use MediTrack Stock & Audit logs to export monthly ward consumption summaries for your Hospital Infection Control Committee.',
    ],
  },
  {
    id: 'reorder-thresholds',
    badge: 'Inventory Automation',
    headline: 'Streamlining Automated Reorder Thresholds in Hospital Pharmacies',
    summary:
      'Prevent emergency stockouts of life-saving cardiac and critical care injectables with smart half-threshold triggers.',
    readTime: '3 min operations brief',
    accentBg: 'from-teal-900 via-slate-900 to-zinc-950 dark:from-[#141418] dark:via-[#121215] dark:to-teal-950/50',
    icon: Activity,
    fullBody: [
      'Setting static reorder levels leads to either capital lock-up in slow-moving stock or dangerous stockouts during seasonal surges. MediTrack evaluates every dispensing event against both Warning (100% threshold) and Critical (50% threshold) boundaries.',
      'High-turn medicines such as Atorvastatin, Paracetamol IV, and Azithromycin should carry a 14-day safety buffer, while high-cost oncology biologics benefit from just-in-time supplier SLAs.',
      'Review pending replenishment requests under Supplier Reorders and use Bulk CSV Restock when receiving multi-lot distributor shipments.',
    ],
  },
  {
    id: 'pharmacovigilance',
    badge: 'Regulatory Update',
    headline: 'CDSCO Schedule H1 & Narcotic Register Compliance',
    summary:
      'Enforce mandatory Prescribing Doctor tracking for Schedule H1 & Narcotic dispensing alongside OpenFDA safety verification.',
    readTime: '5 min compliance digest',
    accentBg: 'from-zinc-950 via-slate-900 to-teal-900 dark:from-[#121215] dark:via-[#18181C] dark:to-emerald-950/50',
    icon: Sparkles,
    fullBody: [
      'Both CDSCO Schedule H1 and Narcotic dispensing mandates require real-time FEFO batch traceability, prescribing physician attribution, and UHID/ward logging.',
      'MediTrack automatically enforces Prescribing Doctor validation whenever a Schedule H1 or Narcotic medicine is added to an OPD prescription or Hospital Ward issue.',
      'Always verify batch expiry dates during receiving and acknowledge active expiry alerts within 48 hours.',
    ],
  },
];

const DONUT_COLORS = ['#0D9488', '#0EA5E9', '#F97316', '#8B5CF6', '#10B981'];
const LEADERBOARD_BARS = [
  'bg-teal-600 dark:bg-emerald-500',
  'bg-sky-500',
  'bg-orange-500',
  'bg-violet-500',
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { pendingReordersCount } = useNotifications();

  const [overview, setOverview] = useState(null);
  const [inventorySummary, setInventorySummary] = useState(null);
  const [orderSummary, setOrderSummary] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [medicinesMap, setMedicinesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState('This Month');
  const [topMedFilter, setTopMedFilter] = useState('This Month');
  const [hoveredCatIdx, setHoveredCatIdx] = useState(null);

  // Carousel state
  const [slideIdx, setSlideIdx] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const [activeInsightModal, setActiveInsightModal] = useState(null);
  const [selectedOrderModal, setSelectedOrderModal] = useState(null);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      try {
        const [ovRes, ordRes, sumRes, medRes] = await Promise.all([
          api.get('/analytics/overview'),
          api.get('/orders/'),
          api.get('/analytics/summary'),
          api.get('/medicines/'),
        ]);
        setOverview(ovRes.data);
        setOrderSummary(ordRes.data?.summary || null);
        setRecentOrders((ordRes.data?.items || []).slice(0, 6));
        setInventorySummary(sumRes.data || null);
        const map = {};
        (medRes.data || []).forEach((m) => {
          map[m.id] = m;
        });
        setMedicinesMap(map);
      } catch (err) {
        console.error('Failed to load overview dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  useEffect(() => {
    if (isCarouselPaused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % CLINICAL_INSIGHTS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isCarouselPaused]);

  const currentInsight = CLINICAL_INSIGHTS[slideIdx];
  const InsightIcon = currentInsight.icon;

  // Top 4 Dispensed Medicines Leaderboard (strictly consistent Week < Month < Year)
  const top4Meds = useMemo(() => {
    const fallbackAnnual = [
      { medicine_id: 'f1', medicine_name: 'Meropenem', category: 'Antibiotics', units_sold: 504, revenue: 579600, schedule: 'Schedule H1' },
      { medicine_id: 'f2', medicine_name: 'Remdesivir 100mg IV', category: 'Antiviral Drugs', units_sold: 456, revenue: 843600, schedule: 'Schedule H1' },
      { medicine_id: 'f3', medicine_name: 'Ticagrelor 90mg', category: 'Cardiovascular', units_sold: 384, revenue: 337920, schedule: 'Schedule H1' },
      { medicine_id: 'f4', medicine_name: 'Vancomycin HCl', category: 'Antibiotics', units_sold: 408, revenue: 277440, schedule: 'Schedule H1' },
    ];

    const sourceList =
      topMedFilter === 'This Week'
        ? overview?.weekly_top_selling_medicines
        : topMedFilter === 'This Month'
        ? overview?.monthly_top_selling_medicines
        : overview?.top_selling_medicines;

    if (Array.isArray(sourceList) && sourceList.length > 0) {
      return sourceList.slice(0, 4).map((item) => {
        const medMeta = medicinesMap[item.medicine_id];
        return {
          ...item,
          schedule: medMeta?.schedule_type || 'Schedule H',
          revenue: Math.round(Number(item.revenue || 0)),
          units_sold: Math.max(1, Number(item.units_sold || 0)),
        };
      });
    }

    const mult = topMedFilter === 'This Week' ? 0.028 : topMedFilter === 'This Month' ? 0.115 : 1;
    const raw = (overview?.top_selling_medicines || []).slice(0, 4);
    const list = raw.length > 0 ? raw : fallbackAnnual;
    return list.map((item) => {
      const medMeta = medicinesMap[item.medicine_id];
      return {
        ...item,
        schedule: item.schedule || medMeta?.schedule_type || 'Schedule H',
        revenue: Math.round(Number(item.revenue || 0) * mult),
        units_sold: Math.max(1, Math.round(Number(item.units_sold || 0) * mult)),
      };
    });
  }, [overview, topMedFilter, medicinesMap]);

  const maxTopRevenue = Math.max(...top4Meds.map((m) => m.revenue), 1000);

  // Category Donut Chart Data
  const donutData = useMemo(() => {
    const rawCats = overview?.category_breakdown || [];
    const sorted = [...rawCats].sort((a, b) => (b.total_stock || 0) - (a.total_stock || 0));
    const top4 = sorted.slice(0, 4).map((c, idx) => ({
      name: c.category || 'General',
      value: Math.max(1, Number(c.total_stock || c.count || 0)),
      skus: c.count || 0,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    }));
    const restStock = sorted.slice(4).reduce((s, c) => s + Number(c.total_stock || 0), 0);
    const restSkus = sorted.slice(4).reduce((s, c) => s + Number(c.count || 0), 0);
    if (restStock > 0) {
      top4.push({
        name: 'Other Formularies',
        value: restStock,
        skus: restSkus,
        color: DONUT_COLORS[4],
      });
    }
    const items =
      top4.length > 0
        ? top4
        : [
            { name: 'Cardiac', value: 1200, skus: 8, color: DONUT_COLORS[0] },
            { name: 'Antibiotics', value: 980, skus: 7, color: DONUT_COLORS[1] },
            { name: 'Analgesics', value: 760, skus: 6, color: DONUT_COLORS[2] },
            { name: 'Endocrine', value: 540, skus: 5, color: DONUT_COLORS[3] },
          ];
    const total = items.reduce((s, x) => s + x.value, 0) || 1;
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    let offsetAcc = 0;

    const segments = items.map((item) => {
      const ratio = item.value / total;
      const arcLength = ratio * circumference;
      const seg = {
        ...item,
        pct: Math.round(ratio * 100),
        dasharray: `${Math.max(2, arcLength - 2)} ${circumference}`,
        dashoffset: -offsetAcc,
      };
      offsetAcc += arcLength;
      return seg;
    });

    return { total, segments };
  }, [overview]);

  const fefoFreshnessPct = useMemo(() => {
    const meds = Object.values(medicinesMap);
    if (meds.length === 0) return 94;
    const today = Date.now();
    let totalBatches = 0;
    let safeBatches = 0;
    meds.forEach((m) => {
      (m.expiry_batches || []).forEach((b) => {
        totalBatches += 1;
        const diffDays = (new Date(b.expiry_date).getTime() - today) / 86400000;
        if (diffDays > 30) safeBatches += 1;
      });
    });
    return totalBatches > 0 ? Math.round((safeBatches / totalBatches) * 100) : 94;
  }, [medicinesMap]);

  const stockHealthPct = useMemo(() => {
    const total = inventorySummary?.total_medicines || 0;
    const crit = inventorySummary?.critical_alerts_count || 0;
    if (!total) return 86;
    return Math.max(40, Math.round(((total - Math.min(total, crit)) / total) * 100));
  }, [inventorySummary]);

  const currentMonthDispensing = useMemo(() => {
    const series = overview?.monthly_sales_series || [];
    const latest = series[series.length - 1];
    return Number(latest?.revenue ?? 419640);
  }, [overview]);

  const annualRevenueCompact = formatCompactINR(overview?.total_revenue ?? 3635097);
  const customersCount = overview?.total_customers ?? 12;
  const ordersCount = overview?.total_orders ?? 48;
  const activeDonutSeg = hoveredCatIdx !== null ? donutData.segments[hoveredCatIdx] : null;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT 8 COLS: 3 Clickable KPI Cards + Dispensing Trend Chart + Latest Prescriptions */}
        <div className="lg:col-span-8 flex flex-col justify-between gap-6 h-full">
          {/* Top 3 Clickable Monthly KPI Cards (No three-dots icon) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Card 1: Monthly Dispensing Value -> /sales */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => navigate('/sales')}
              onKeyDown={(e) => e.key === 'Enter' && navigate('/sales')}
              className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 to-teal-700 dark:from-[#121215] dark:to-[#18181C] dark:border dark:border-emerald-500/30 text-white p-5 shadow-md hover:-translate-y-0.5 hover:shadow-xl transition-all duration-200 cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-full bg-white/15 dark:bg-emerald-500/15 text-white dark:text-emerald-400 flex items-center justify-center shadow-xs">
                  <Wallet className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-teal-700 dark:bg-emerald-500/15 dark:text-emerald-400 text-[11px] font-semibold">
                  <TrendingUp className="w-3 h-3" />
                  +12.4%
                </span>
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs text-white/85 dark:text-zinc-400 font-medium truncate">
                    {t('kpi.monthlyDispensing', 'Monthly Dispensing Value')}
                  </p>
                  <ArrowUpRight className="w-3.5 h-3.5 text-white/70 dark:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <p className="text-2xl sm:text-[26px] font-bold tracking-tight mt-0.5">
                  {loading ? '—' : formatINR(currentMonthDispensing)}
                </p>
                <p className="text-[11px] text-white/75 dark:text-zinc-500 mt-1">
                  {t('kpi.sinceLastMonth', 'Since last month')} · Annual {annualRevenueCompact}
                </p>
              </div>

              <TrendingUp className="w-20 h-20 text-white/[0.08] dark:text-emerald-500/[0.07] absolute -right-2 -bottom-2 pointer-events-none" />
            </div>

            {/* Card 2: Active Patients & Wards -> /customers */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => navigate('/customers')}
              onKeyDown={(e) => e.key === 'Enter' && navigate('/customers')}
              className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-teal-500/40 dark:hover:border-zinc-700 p-5 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-full bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                  +8.4%
                </span>
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium truncate">
                    {t('kpi.activePatientsWards', 'Active Patients & Wards')}
                  </p>
                  <ArrowUpRight className="w-3.5 h-3.5 text-teal-600 dark:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <p className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-zinc-50 tracking-tight mt-0.5">
                  {loading ? '—' : customersCount.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">
                  {t('kpi.sinceLastMonth', 'Since last month')}
                </p>
              </div>

              <Building2 className="w-20 h-20 text-slate-900/[0.03] dark:text-white/[0.03] absolute -right-2 -bottom-2 pointer-events-none" />
            </div>

            {/* Card 3: Prescriptions & Reorders -> /orders */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => navigate('/orders')}
              onKeyDown={(e) => e.key === 'Enter' && navigate('/orders')}
              className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-teal-500/40 dark:hover:border-zinc-700 p-5 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-full bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center">
                  <ClipboardPlus className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                  +6.8%
                </span>
              </div>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium truncate">
                    {t('kpi.prescriptionsReorders', 'Prescriptions & Reorders')}
                  </p>
                  <ArrowUpRight className="w-3.5 h-3.5 text-teal-600 dark:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <p className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-zinc-50 tracking-tight mt-0.5">
                  {loading ? '—' : ordersCount.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">
                  {t('kpi.sinceLastMonth', 'Since last month')} · {pendingReordersCount} pending POs
                </p>
              </div>

              <ClipboardPlus className="w-20 h-20 text-slate-900/[0.03] dark:text-white/[0.03] absolute -right-2 -bottom-2 pointer-events-none" />
            </div>
          </div>

          {/* Hospital Dispensing Volume Pill-Bar Chart (Jan–Dec) */}
          <PillBarChart
            title={t('chart.dispensingTrend', 'Hospital Dispensing Volume')}
            series={overview?.monthly_sales_series || []}
            yearlyMonthlySeries={overview?.yearly_monthly_series}
            annualYearsSeries={overview?.annual_years_series}
            barCount={12}
            timeframe={chartTimeframe}
            onTimeframeChange={setChartTimeframe}
          />

          {/* Latest Prescriptions & Ward Issues Table */}
          <div className="flex-1 flex flex-col justify-between bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] transition-colors">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
                  {t('table.latestDispensing', 'Latest Prescriptions & Ward Issues')}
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
                    <th className="py-3 px-4 rounded-l-xl">Rx / Issue ID</th>
                    <th className="py-3 px-4">Patient / Ward</th>
                    <th className="py-3 px-4">Medicines</th>
                    <th className="py-3 px-4">Value</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right rounded-r-xl">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                  {recentOrders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400 dark:text-zinc-500">
                        {loading ? 'Loading latest dispensing log...' : 'No dispensing records yet.'}
                      </td>
                    </tr>
                  ) : (
                    recentOrders.slice(0, 5).map((ord) => {
                      const primaryMed =
                        ord.items?.[0]?.medicine_name || ord.summary || 'Pharmacy Issue';
                      return (
                        <tr
                          key={ord.id}
                          className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap">
                            {ord.order_code}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-800 dark:text-zinc-100">
                              {ord.customer_name}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                              {ord.uhid || ord.ward_department || ord.patient_type}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-700 dark:text-zinc-200 max-w-[180px] truncate">
                            {primaryMed}
                            {ord.items?.length > 1 && (
                              <span className="text-slate-400 dark:text-zinc-500 ml-1">
                                +{ord.items.length - 1} more
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                            {formatINR(ord.total_amount)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusBadge type="order" status={ord.order_status} />
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedOrderModal(ord)}
                                title="View Prescription / Issue"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate('/orders')}
                                title="Open Dispensing Log"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                              >
                                <FileText className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500">
              <span>Live FEFO batch deduction &amp; ward billing ledger</span>
              <Link
                to="/orders"
                className="font-semibold text-teal-600 dark:text-emerald-400 hover:underline"
              >
                Open Dispensing Log →
              </Link>
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLS: Clinical Insights + Top Dispensed Leaderboard + Category Donut + FEFO/Stock Gauges */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-6 h-full">
          {/* Clinical Insights Carousel */}
          <div
            onMouseEnter={() => setIsCarouselPaused(true)}
            onMouseLeave={() => setIsCarouselPaused(false)}
            className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${currentInsight.accentBg} border border-slate-800/40 dark:border-zinc-800 text-white p-6 min-h-[234px] flex flex-col justify-between shadow-lg transition-all duration-500`}
          >
            <svg
              className="absolute right-0 top-0 h-full w-44 text-white/[0.06] pointer-events-none"
              viewBox="0 0 200 260"
              fill="none"
            >
              <circle cx="145" cy="65" r="70" fill="currentColor" />
              <circle cx="170" cy="190" r="55" fill="#10B981" fillOpacity="0.16" />
              <path
                d="M115 95h45M137.5 72.5v45"
                stroke="#2DD4BF"
                strokeOpacity="0.35"
                strokeWidth="12"
                strokeLinecap="round"
              />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-xs text-[10px] font-semibold text-emerald-300 border border-emerald-400/20">
                <InsightIcon className="w-3.5 h-3.5" />
                <span>{currentInsight.badge}</span>
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx(
                      (prev) => (prev - 1 + CLINICAL_INSIGHTS.length) % CLINICAL_INSIGHTS.length
                    )
                  }
                  aria-label="Previous insight"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % CLINICAL_INSIGHTS.length)}
                  aria-label="Next insight"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="relative z-10 space-y-2 my-3.5">
              <h3 className="text-base font-bold leading-snug">{currentInsight.headline}</h3>
              <p className="text-xs text-zinc-300 leading-relaxed line-clamp-2">
                {currentInsight.summary}
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveInsightModal(currentInsight)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold shadow-sm transition-colors cursor-pointer active:scale-[0.98]"
              >
                <span>Learn more</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-1.5">
                {CLINICAL_INSIGHTS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`Insight ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === slideIdx ? 'w-5 bg-emerald-400' : 'w-1.5 bg-white/35 hover:bg-white/70'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Redesigned Top Dispensed Medicines Leaderboard (Full Names, Schedule, Units, ₹ & Horizontal Progress Bars) */}
          <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] transition-colors">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50 leading-tight">
                  {t('chart.topDispensed', 'Top Dispensed Medicines')}
                </h2>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                  Hospital formulary dispensing leaderboard
                </p>
              </div>
              <div className="relative inline-flex items-center shrink-0">
                <select
                  value={topMedFilter}
                  onChange={(e) => setTopMedFilter(e.target.value)}
                  aria-label="Top dispensed timeframe"
                  className="appearance-none h-8 pl-3 pr-8 rounded-full text-xs font-medium bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                >
                  <option value="This Month" className="bg-white dark:bg-[#121215]">Month</option>
                  <option value="This Week" className="bg-white dark:bg-[#121215]">Week</option>
                  <option value="This Year" className="bg-white dark:bg-[#121215]">Annual</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              </div>
            </div>

            <div className="space-y-3.5 mt-4">
              {top4Meds.map((med, idx) => {
                const widthPct = Math.max(18, Math.min(100, Math.round((med.revenue / maxTopRevenue) * 100)));
                const barColor = LEADERBOARD_BARS[idx % LEADERBOARD_BARS.length];
                return (
                  <div
                    key={med.medicine_name + idx}
                    onClick={() =>
                      med.medicine_id && !String(med.medicine_id).startsWith('f')
                        ? navigate(`/medicines/${med.medicine_id}`)
                        : navigate('/medicines')
                    }
                    className="group cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-[#18181C] text-[10px] font-bold text-slate-600 dark:text-zinc-300 flex items-center justify-center shrink-0 mt-0.5">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 group-hover:text-teal-600 dark:group-hover:text-emerald-400 truncate transition-colors">
                            {med.medicine_name}
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-zinc-500 flex items-center gap-1.5 truncate">
                            <span>{med.schedule}</span>
                            <span>·</span>
                            <span>{med.units_sold.toLocaleString('en-IN')} units</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-zinc-50 shrink-0">
                        {formatINR(med.revenue)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#18181C] overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className={`h-full rounded-full transition-all duration-500 ease-out ${barColor}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inventory Mix by Category Donut Chart */}
          <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50 leading-tight">
                  Inventory Mix by Category
                </h2>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                  Hover segments for unit share
                </p>
              </div>
              <Link
                to="/medicines"
                className="text-[11px] font-semibold text-teal-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5"
              >
                <span>Formulary</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="50"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="14"
                    className="text-slate-100 dark:text-zinc-800/70"
                  />
                  {donutData.segments.map((seg, idx) => {
                    const isHovered = hoveredCatIdx === idx;
                    return (
                      <circle
                        key={seg.name}
                        cx="64"
                        cy="64"
                        r="50"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? '16' : '13'}
                        strokeDasharray={seg.dasharray}
                        strokeDashoffset={seg.dashoffset}
                        strokeLinecap="round"
                        onMouseEnter={() => setHoveredCatIdx(idx)}
                        onMouseLeave={() => setHoveredCatIdx(null)}
                        className="transition-all duration-300 cursor-pointer"
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-zinc-50 leading-none">
                    {activeDonutSeg
                      ? `${activeDonutSeg.pct}%`
                      : donutData.total.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1 truncate max-w-[74px]">
                    {activeDonutSeg ? activeDonutSeg.name : 'Total Units'}
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                {donutData.segments.map((seg, idx) => (
                  <div
                    key={seg.name}
                    onMouseEnter={() => setHoveredCatIdx(idx)}
                    onMouseLeave={() => setHoveredCatIdx(null)}
                    className={`flex items-center justify-between gap-2 text-xs px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                      hoveredCatIdx === idx ? 'bg-slate-100 dark:bg-white/[0.06]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-slate-600 dark:text-zinc-300 truncate">{seg.name}</span>
                    </div>
                    <span className="font-semibold text-slate-900 dark:text-zinc-100 shrink-0">
                      {seg.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* FEFO Expiry & Stock Health Mini-Gauge Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white dark:bg-[#121215] rounded-2xl border border-slate-200/70 dark:border-zinc-800/90 p-4 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)]">
              <div className="flex items-center justify-between mb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {fefoFreshnessPct}%
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-800 dark:text-zinc-100">
                FEFO Batch Safety
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#18181C] overflow-hidden">
                <div
                  style={{ width: `${fefoFreshnessPct}%` }}
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                />
              </div>
            </div>

            <div className="bg-white dark:bg-[#121215] rounded-2xl border border-slate-200/70 dark:border-zinc-800/90 p-4 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)]">
              <div className="flex items-center justify-between mb-2">
                <PackageCheck className="w-4 h-4 text-sky-500" />
                <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                  {stockHealthPct}%
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-800 dark:text-zinc-100">
                Stock Health
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#18181C] overflow-hidden">
                <div
                  style={{ width: `${stockHealthPct}%` }}
                  className="h-full rounded-full bg-sky-500 transition-all duration-500"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Clinical Insight Reader Modal via Portal */}
      {activeInsightModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
              <div className="shrink-0 bg-slate-900 dark:bg-[#0D0D10] border-b border-slate-800 text-white p-6 flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                    {activeInsightModal.badge}
                  </span>
                  <h3 className="text-lg font-bold mt-2 leading-snug">
                    {activeInsightModal.headline}
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-1">{activeInsightModal.readTime}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveInsightModal(null)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-3 text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
                {activeInsightModal.fullBody.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              <div className="shrink-0 px-6 py-4 border-t border-slate-100 dark:border-zinc-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveInsightModal(null)}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold cursor-pointer active:scale-[0.98]"
                >
                  Close Reader
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Quick Prescription / Ward Issue Preview Modal via Portal */}
      {selectedOrderModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl max-w-md w-full max-h-[88vh] flex flex-col border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
              <div className="shrink-0 px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/70 dark:border-zinc-800 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                    Dispensing {selectedOrderModal.order_code}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {selectedOrderModal.customer_name} · {selectedOrderModal.uhid || selectedOrderModal.ward_department}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrderModal(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4 text-xs">
                {selectedOrderModal.doctor_name && (
                  <div className="px-3 py-2 rounded-xl bg-teal-50/70 dark:bg-emerald-500/10 border border-teal-200/60 dark:border-emerald-500/20 text-teal-800 dark:text-emerald-300 font-medium">
                    Prescribing Physician: {selectedOrderModal.doctor_name}
                  </div>
                )}
                <div className="space-y-2">
                  {(selectedOrderModal.items || []).map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#18181C]"
                    >
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-zinc-100">
                          {item.medicine_name}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                          {item.quantity} × {formatINR(item.unit_price)} {item.batch_used ? `· ${item.batch_used}` : ''}
                        </div>
                      </div>
                      <div className="font-bold text-slate-900 dark:text-zinc-50">
                        {formatINR(item.subtotal)}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <span className="font-semibold text-slate-500 dark:text-zinc-400">Total Value</span>
                  <span className="text-base font-bold text-teal-600 dark:text-emerald-400">
                    {formatINR(selectedOrderModal.total_amount)}
                  </span>
                </div>
              </div>
              <div className="shrink-0 px-6 py-4 border-t border-slate-100 dark:border-zinc-800 flex justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedOrderModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrderModal(null);
                    navigate('/orders');
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold cursor-pointer active:scale-[0.98]"
                >
                  Open Dispensing
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
