import React, { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { RefreshCw } from 'lucide-react';
import axiosInstance from '../../../Components/AdminSite/utils/axiosInstance';
import { WAREHOUSES, SYSTEM } from '../../../Components/Endpoint/Endpoint';

const AGE_COLORS = {
  '0-30': '#16a34a',
  '31-60': '#65a30d',
  '61-90': '#ea580c',
  '91-180': '#f97316',
  '180+': '#dc2626',
};

const getAgeBracket = (days) => {
  if (days <= 30) return '0-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  if (days <= 180) return '91-180';
  return '180+';
};

const StockAgingReportPage = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [agingData, setAgingData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [warehouse, setWarehouse] = useState('all');
  const [warehouses, setWarehouses] = useState([]);

  const fetchWarehouses = useCallback(async () => {
    try {
      const response = await axiosInstance.get(WAREHOUSES.BASE);
      setWarehouses(response.data?.data || []);
    } catch (err) {
      console.error('Failed to fetch warehouses:', err);
    }
  }, []);

  const fetchStockAging = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = warehouse !== 'all' ? { warehouseId: warehouse } : {};
      const response = await axiosInstance.get(SYSTEM.STOCK_AGING, { params });
      setAgingData(response.data?.data?.items || []);
      setSummary(response.data?.data?.summary || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch stock aging report');
    } finally {
      setLoading(false);
    }
  }, [warehouse]);

  useEffect(() => {
    fetchWarehouses();
  }, [fetchWarehouses]);

  useEffect(() => {
    fetchStockAging();
  }, [fetchStockAging]);

  const chartData = summary
    ? [
        { name: '0-30 days', count: summary.age_0_30?.count || 0, value: summary.age_0_30?.value || 0 },
        { name: '31-60 days', count: summary.age_31_60?.count || 0, value: summary.age_31_60?.value || 0 },
        { name: '61-90 days', count: summary.age_61_90?.count || 0, value: summary.age_61_90?.value || 0 },
        { name: '91-180 days', count: summary.age_91_180?.count || 0, value: summary.age_91_180?.value || 0 },
        { name: '180+ days', count: summary.age_180_plus?.count || 0, value: summary.age_180_plus?.value || 0 },
      ]
    : [];

  const formatCurrency = (value) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(value || 0);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center text-sm text-slate-600">
        Loading stock aging report...
      </div>
    );
  }

  const buckets = [
    { label: '0-30 Days', data: summary?.age_0_30, box: 'border-green-200 bg-green-50', text: 'text-green-700' },
    { label: '31-60 Days', data: summary?.age_31_60, box: 'border-lime-200 bg-lime-50', text: 'text-lime-700' },
    { label: '61-90 Days', data: summary?.age_61_90, box: 'border-amber-200 bg-amber-50', text: 'text-amber-700' },
    { label: '91-180 Days', data: summary?.age_91_180, box: 'border-orange-200 bg-orange-50', text: 'text-orange-700' },
    { label: '180+ Days', data: summary?.age_180_plus, box: 'border-red-200 bg-red-50', text: 'text-red-700' },
  ];

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-800">Stock Aging Report</h1>
        <div className="flex items-center gap-3">
          <select
            value={warehouse}
            onChange={(e) => setWarehouse(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">All Warehouses</option>
            {warehouses.map((wh) => (
              <option key={wh.Id} value={wh.Id}>
                {wh.Name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={fetchStockAging}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {buckets.map((bucket) => (
            <div key={bucket.label} className={`rounded-xl border p-4 ${bucket.box}`}>
              <p className="text-xs font-medium text-slate-600">{bucket.label}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{bucket.data?.count || 0}</p>
              <p className={`mt-1 text-sm font-semibold ${bucket.text}`}>
                {formatCurrency(bucket.data?.value || 0)}
              </p>
            </div>
          ))}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl bg-white p-5 shadow-sm md:col-span-2">
            <h3 className="mb-4 text-base font-semibold text-slate-800">Stock Value by Age</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Legend />
                <Bar dataKey="value" name="Value">
                  {chartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={Object.values(AGE_COLORS)[index]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-semibold text-slate-800">Item Count Distribution</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ count }) => `${count}`}
                  outerRadius={80}
                  dataKey="count"
                >
                  {chartData.map((_, index) => (
                    <Cell key={`pie-cell-${index}`} fill={Object.values(AGE_COLORS)[index]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 text-left">Product Code</th>
              <th className="px-4 py-3 text-left">Product Name</th>
              <th className="px-4 py-3 text-right">Quantity</th>
              <th className="px-4 py-3 text-right">Value</th>
              <th className="px-4 py-3 text-right">Last Movement</th>
              <th className="px-4 py-3 text-center">Age (Days)</th>
              <th className="px-4 py-3 text-left">Warehouse</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {agingData.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No aging data available
                </td>
              </tr>
            ) : (
              agingData.map((item, index) => {
                const bracket = getAgeBracket(item.AgeDays || 0);
                return (
                  <tr key={item.ProductCode || index} className="hover:bg-slate-50">
                    <td className="px-4 py-3">{item.ProductCode}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{item.ProductName}</td>
                    <td className="px-4 py-3 text-right">{item.StockQuantity}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(item.TotalValue)}</td>
                    <td className="px-4 py-3 text-right">
                      {item.LastMovementDate ? new Date(item.LastMovementDate).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: AGE_COLORS[bracket] }}
                      >
                        {item.AgeDays} days
                      </span>
                    </td>
                    <td className="px-4 py-3">{item.WarehouseName || 'N/A'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl bg-slate-100 p-4 text-xs text-slate-600">
        <strong>Stock Aging Report:</strong> Shows how long inventory has been sitting in your warehouse. Older stock (90+ days)
        may indicate slow-moving items requiring attention.
      </div>
    </div>
  );
};

export default StockAgingReportPage;
