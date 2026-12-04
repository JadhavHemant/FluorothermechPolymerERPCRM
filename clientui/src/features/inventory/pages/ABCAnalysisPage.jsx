import React, { useState, useEffect, useCallback } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { RefreshCw } from 'lucide-react';
import axiosInstance from '../../../Components/AdminSite/utils/axiosInstance';
import { WAREHOUSES, SYSTEM } from '../../../Components/Endpoint/Endpoint';

const COLORS = {
  A: '#16a34a',
  B: '#ea580c',
  C: '#dc2626',
};

const ABCAnalysisPage = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [analysisData, setAnalysisData] = useState([]);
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

  const fetchABCAnalysis = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = warehouse !== 'all' ? { warehouseId: warehouse } : {};
      const response = await axiosInstance.get(SYSTEM.ABC_ANALYSIS, { params });
      setAnalysisData(response.data?.data?.items || []);
      setSummary(response.data?.data?.summary || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch ABC analysis');
    } finally {
      setLoading(false);
    }
  }, [warehouse]);

  useEffect(() => {
    fetchWarehouses();
  }, [fetchWarehouses]);

  useEffect(() => {
    fetchABCAnalysis();
  }, [fetchABCAnalysis]);

  const pieChartData = summary
    ? [
        { name: 'Class A', value: summary.categoryA?.count || 0, percentage: summary.categoryA?.percentage || 0 },
        { name: 'Class B', value: summary.categoryB?.count || 0, percentage: summary.categoryB?.percentage || 0 },
        { name: 'Class C', value: summary.categoryC?.count || 0, percentage: summary.categoryC?.percentage || 0 },
      ]
    : [];

  const valueChartData = summary
    ? [
        { name: 'Class A', value: summary.categoryA?.value || 0 },
        { name: 'Class B', value: summary.categoryB?.value || 0 },
        { name: 'Class C', value: summary.categoryC?.value || 0 },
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
        Loading ABC analysis...
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-800">ABC Analysis</h1>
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
            onClick={fetchABCAnalysis}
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-green-200 bg-green-50 p-5">
            <h2 className="text-sm font-semibold text-green-700">Class A (High Value)</h2>
            <p className="mt-2 text-3xl font-bold text-slate-900">{summary.categoryA?.count || 0}</p>
            <p className="mt-1 text-xs text-slate-600">
              {(summary.categoryA?.percentage || 0).toFixed(1)}% of items | {(summary.categoryA?.valuePercentage || 0).toFixed(1)}% of value
            </p>
            <p className="mt-2 text-lg font-semibold text-green-700">{formatCurrency(summary.categoryA?.value || 0)}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="text-sm font-semibold text-amber-700">Class B (Medium Value)</h2>
            <p className="mt-2 text-3xl font-bold text-slate-900">{summary.categoryB?.count || 0}</p>
            <p className="mt-1 text-xs text-slate-600">
              {(summary.categoryB?.percentage || 0).toFixed(1)}% of items | {(summary.categoryB?.valuePercentage || 0).toFixed(1)}% of value
            </p>
            <p className="mt-2 text-lg font-semibold text-amber-700">{formatCurrency(summary.categoryB?.value || 0)}</p>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50 p-5">
            <h2 className="text-sm font-semibold text-red-700">Class C (Low Value)</h2>
            <p className="mt-2 text-3xl font-bold text-slate-900">{summary.categoryC?.count || 0}</p>
            <p className="mt-1 text-xs text-slate-600">
              {(summary.categoryC?.percentage || 0).toFixed(1)}% of items | {(summary.categoryC?.valuePercentage || 0).toFixed(1)}% of value
            </p>
            <p className="mt-2 text-lg font-semibold text-red-700">{formatCurrency(summary.categoryC?.value || 0)}</p>
          </div>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-semibold text-slate-800">Item Distribution</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percentage }) => `${name}: ${Number(percentage || 0).toFixed(1)}%`}
                  outerRadius={100}
                  dataKey="value"
                >
                  {pieChartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={Object.values(COLORS)[index]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-semibold text-slate-800">Value Distribution</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={valueChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Bar dataKey="value">
                  {valueChartData.map((_, index) => (
                    <Cell key={`bar-cell-${index}`} fill={Object.values(COLORS)[index]} />
                  ))}
                </Bar>
              </BarChart>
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
              <th className="px-4 py-3 text-right">Cumulative %</th>
              <th className="px-4 py-3 text-center">Classification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {analysisData.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No data available for ABC analysis
                </td>
              </tr>
            ) : (
              analysisData.map((item, index) => (
                <tr key={item.ProductCode || index} className="hover:bg-slate-50">
                  <td className="px-4 py-3">{item.ProductCode}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{item.ProductName}</td>
                  <td className="px-4 py-3 text-right">{item.StockQuantity}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(item.TotalValue)}</td>
                  <td className="px-4 py-3 text-right">{item.CumulativePercentage?.toFixed(2)}%</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: COLORS[item.Classification] || '#64748b' }}
                    >
                      Class {item.Classification}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl bg-slate-100 p-4 text-xs text-slate-600">
        <strong>ABC Analysis:</strong> Class A items (high value) typically represent 70-80% of inventory value and 10-20% of items.
        Class B items represent 15-25% of value and 20-30% of items. Class C items represent 5-10% of value and 50-70% of items.
      </div>
    </div>
  );
};

export default ABCAnalysisPage;
