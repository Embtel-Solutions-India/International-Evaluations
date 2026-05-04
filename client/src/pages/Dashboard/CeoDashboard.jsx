import React, { useEffect, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Link } from 'react-router-dom';
import { getOrgReport } from '../../api/reportApi.js';
import { getTopPerformers as getCeoTopPerformers, getOrgHeatmap } from '../../api/orgApi.js';
import { getOrderStats } from '../../api/orderApi.js';
import KpiCard from '../../components/common/KpiCard.jsx';
import PipelineBar from '../../components/charts/PipelineBar.jsx';
import StageDonut from '../../components/charts/StageDonut.jsx';
import TeamCompareBar from '../../components/charts/TeamCompareBar.jsx';
import MultiSeriesSalesChart from '../../components/charts/MultiSeriesSalesChart.jsx';
import MultiSeriesMarketingChart from '../../components/charts/MultiSeriesMarketingChart.jsx';
import ForecastCard from '../../components/charts/ForecastCard.jsx';
import HeatmapChart from '../../components/charts/HeatmapChart.jsx';
import Spinner from '../../components/common/Spinner.jsx';

export default function CeoDashboard() {
  const [report, setReport] = useState(null);
  const [orderStats, setOrderStats] = useState(null);
  const [topPerformers, setTopPerformers] = useState([]);
  const [heatmapData, setHeatmapData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState(30);

  const to = format(new Date(), 'yyyy-MM-dd');
  const from = format(subDays(new Date(), range), 'yyyy-MM-dd');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      getOrgReport({ from, to }),
      getCeoTopPerformers().catch(() => []),
      getOrderStats().catch(() => null),
    ]).then(([rep, top, stats]) => {
      setReport(rep);
      setTopPerformers(top || []);
      setOrderStats(stats);
    }).finally(() => setLoading(false));
  }, [from, to]);

  useEffect(() => {
    getOrgHeatmap().then(res => setHeatmapData(res.grid || [])).catch(() => {});
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;

  const { sales = {}, marketing = {}, efficiency = {} } = report || {};

  const byStage = orderStats?.byStage || {};
  const totalOrders = orderStats?.total || 0;
  const overdueOrders = orderStats?.overdue || 0;
  const activeOrders = totalOrders
    - (byStage['Delivered'] || 0)
    - (byStage['Rejected / Cancelled'] || 0);
  const professorStages =
    (byStage['Professor Assignment'] || 0) + (byStage['Draft Ready for Review'] || 0);
  const professorUtilization = activeOrders > 0
    ? Math.round((professorStages / activeOrders) * 100)
    : 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Organization Overview</h1>
          <p className="text-sm text-gray-500">{format(new Date(from), 'MMM d')} — {format(new Date(to), 'MMM d, yyyy')}</p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map(d => (
            <button
              key={d}
              onClick={() => setRange(d)}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${range === d ? 'bg-brand-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Revenue KPIs */}
      <div>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Revenue &amp; Sales</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Total Revenue" value={`$${(sales.totalRevenue || 0).toLocaleString()}`} color="green" />
          <KpiCard label="Expected Revenue" value={`$${(sales.expectedRevenue || 0).toLocaleString()}`} color="blue" />
          <KpiCard label="Consultations" value={sales.callsMade || 0} />
          <KpiCard label="New Inquiries" value={sales.leadsAdded || 0} />
        </div>
      </div>

      {/* Revenue Forecast */}
      <ForecastCard />

      {/* Sales + Marketing charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        <div className="card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h2 className="font-semibold text-gray-900">Sales Performance</h2>
            <Link to="/leaderboard" className="text-xs text-brand-600 hover:underline">Leaderboard</Link>
          </div>
          <MultiSeriesSalesChart view="org" isSuperAdmin />
        </div>
        <div className="card p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900 mb-3 sm:mb-4">Marketing Performance</h2>
          <MultiSeriesMarketingChart view="org" isSuperAdmin />
        </div>
      </div>

      {/* Pipeline + Order Stage charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="card p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900 mb-3 sm:mb-4">Sales Pipeline</h2>
          <PipelineBar data={sales.pipeline || {}} />
        </div>
        <div className="card p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900 mb-3 sm:mb-4">Order Pipeline</h2>
          <StageDonut data={byStage} />
        </div>
      </div>

      {/* Marketing KPIs */}
      <div>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Marketing</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Emails Sent" value={(marketing.emailsSent || 0).toLocaleString()} />
          <KpiCard label="Avg Open Rate" value={`${marketing.avgOpenRate || 0}%`} color="blue" />
          <KpiCard label="Leads Generated" value={marketing.leadsGenerated || 0} color="green" />
          <KpiCard label="Conversions" value={marketing.conversions || 0} color="purple" />
        </div>
      </div>

      {/* Evaluation Orders KPIs */}
      <div>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Evaluation Orders</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Total Orders" value={totalOrders} />
          <KpiCard label="Active Orders" value={activeOrders} color="blue" />
          <KpiCard label="Overdue" value={overdueOrders} color="red" />
          <KpiCard
            label="Professor Utilization"
            value={`${professorUtilization}%`}
            sub={`${professorStages} orders in professor stages`}
            color="purple"
          />
        </div>
      </div>

      {/* Delivered vs Recent */}
      <div>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Delivery</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Delivered" value={byStage['Delivered'] || 0} color="green" />
          <KpiCard label="Final Report Ready" value={byStage['Final Report Ready'] || 0} color="blue" />
          <KpiCard label="Client Review" value={byStage['Client Review'] || 0} />
          <KpiCard label="Rejected / Cancelled" value={byStage['Rejected / Cancelled'] || 0} color="red" />
        </div>
      </div>

      {/* Top Performers */}
      {topPerformers.length > 0 && (
        <div className="card p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900 mb-3 sm:mb-4">Top Performers by Team</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {topPerformers.map((p, i) => (
              <div key={i} className="rounded-xl border border-gray-100 p-4 bg-gray-50">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{p.team}</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center text-sm font-bold">
                    {p.name?.[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{p.name}</p>
                    <p className="text-xs text-gray-500">Score: {p.score}%</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Team Performance + Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        <div className="card p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900 mb-3 sm:mb-4">Team Performance Scores</h2>
          <TeamCompareBar scores={efficiency.teamScores || {}} />
        </div>
        <div className="card p-4 sm:p-5">
          <h2 className="font-semibold text-gray-900 mb-3 sm:mb-4">Activity Heatmap</h2>
          <HeatmapChart data={heatmapData} />
        </div>
      </div>
    </div>
  );
}
