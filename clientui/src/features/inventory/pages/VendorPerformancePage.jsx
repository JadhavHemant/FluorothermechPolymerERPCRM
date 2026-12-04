import React, { useState, useEffect, useCallback } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Search, TrendingUp, CheckCircle, Clock, RefreshCw } from 'lucide-react';
import axiosInstance from '../../../Components/AdminSite/utils/axiosInstance';
import { SYSTEM } from '../../../Components/Endpoint/Endpoint';

const VendorPerformancePage = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [summary, setSummary] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState('30');

  const fetchVendorPerformance = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axiosInstance.get(SYSTEM.VENDOR_PERFORMANCE, {
        params: { days: dateRange },
      });
      setVendors(response.data?.data?.vendors || []);
      setSummary(response.data?.data?.summary || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch vendor performance');
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    fetchVendorPerformance();
  }, [fetchVendorPerformance]);

  const filteredVendors = vendors.filter(
    (vendor) =>
      vendor.Name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vendor.ContactPerson?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getPerformanceRating = (score) => {
    if (score >= 90) return { rating: 5, label: 'Excellent', badgeClass: 'bg-green-100 text-green-800' };
    if (score >= 75) return { rating: 4, label: 'Good', badgeClass: 'bg-emerald-100 text-emerald-800' };
    if (score >= 60) return { rating: 3, label: 'Average', badgeClass: 'bg-amber-100 text-amber-800' };
    if (score >= 40) return { rating: 2, label: 'Below Average', badgeClass: 'bg-orange-100 text-orange-800' };
    return { rating: 1, label: 'Poor', badgeClass: 'bg-red-100 text-red-800' };
  };

  const formatCurrency = (value) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(value || 0);

  const topVendorsChart = vendors.slice(0, 10).map((v) => ({
    name: v.Name?.substring(0, 20) || 'N/A',
    orders: v.TotalOrders || 0,
    value: v.TotalValue || 0,
  }));

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center text-sm text-slate-600">
        Loading vendor performance...
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-800">Vendor Performance</h1>
        <div className="flex items-center gap-3">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="180">Last 6 Months</option>
            <option value="365">Last Year</option>
          </select>
          <button
            type="button"
            onClick={fetchVendorPerformance}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle className="h-4 w-4 text-green-600" /> Total Vendors
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{summary.totalVendors || 0}</p>
            <p className="mt-1 text-xs text-slate-500">Active: {summary.activeVendors || 0}</p>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="h-4 w-4 text-blue-600" /> Total Orders
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{summary.totalOrders || 0}</p>
            <p className="mt-1 text-xs text-slate-500">
              Avg per vendor: {((summary.totalOrders || 0) / (summary.totalVendors || 1)).toFixed(1)}
            </p>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <TrendingUp className="h-4 w-4 text-green-600" /> Total Value
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(summary.totalValue || 0)}</p>
            <p className="mt-1 text-xs text-slate-500">
              Avg per order: {formatCurrency((summary.totalValue || 0) / (summary.totalOrders || 1))}
            </p>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle className="h-4 w-4 text-green-600" /> On-Time Delivery
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{(summary.avgOnTimeRate || 0).toFixed(1)}%</p>
            <p className="mt-1 text-xs text-slate-500">Quality: {(summary.avgQualityRate || 0).toFixed(1)}%</p>
          </div>
        </div>
      )}

      {vendors.length > 0 && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl bg-white p-5 shadow-sm md:col-span-2">
            <h3 className="mb-4 text-base font-semibold text-slate-800">Top 10 Vendors by Orders</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topVendorsChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-35} textAnchor="end" height={80} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="orders" fill="#1976d2" name="Total Orders" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-semibold text-slate-800">Performance Distribution</h3>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-slate-500">Excellent (90-100)</p>
                <p className="text-lg font-bold text-green-600">
                  {vendors.filter((v) => (v.PerformanceScore || 0) >= 90).length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Good (75-89)</p>
                <p className="text-lg font-bold text-emerald-600">
                  {vendors.filter((v) => (v.PerformanceScore || 0) >= 75 && (v.PerformanceScore || 0) < 90).length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Average (60-74)</p>
                <p className="text-lg font-bold text-amber-600">
                  {vendors.filter((v) => (v.PerformanceScore || 0) >= 60 && (v.PerformanceScore || 0) < 75).length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{'Below Average (<60)'}</p>
                <p className="text-lg font-bold text-red-600">
                  {vendors.filter((v) => (v.PerformanceScore || 0) < 60).length}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search vendors by name or contact person..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 text-left">Vendor Name</th>
              <th className="px-4 py-3 text-left">Contact Person</th>
              <th className="px-4 py-3 text-right">Total Orders</th>
              <th className="px-4 py-3 text-right">Total Value</th>
              <th className="px-4 py-3 text-center">On-Time %</th>
              <th className="px-4 py-3 text-center">Quality %</th>
              <th className="px-4 py-3 text-center">Performance</th>
              <th className="px-4 py-3 text-center">Rating</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredVendors.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  {searchTerm ? 'No vendors match your search' : 'No vendor performance data available'}
                </td>
              </tr>
            ) : (
              filteredVendors.map((vendor, index) => {
                const performance = getPerformanceRating(vendor.PerformanceScore || 0);
                return (
                  <tr key={vendor.Id || index} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{vendor.Name || 'N/A'}</td>
                    <td className="px-4 py-3">{vendor.ContactPerson || 'N/A'}</td>
                    <td className="px-4 py-3 text-right">{vendor.TotalOrders || 0}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(vendor.TotalValue || 0)}</td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          (vendor.OnTimeDeliveryRate || 0) >= 80 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {(vendor.OnTimeDeliveryRate || 0).toFixed(0)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          (vendor.QualityRate || 0) >= 80 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {(vendor.QualityRate || 0).toFixed(0)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${performance.badgeClass}`}>
                        {(vendor.PerformanceScore || 0).toFixed(0)} - {performance.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-amber-500">
                      {'★'.repeat(performance.rating)}{'☆'.repeat(5 - performance.rating)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl bg-slate-100 p-4 text-xs text-slate-600">
        <strong>Vendor Performance:</strong> Performance score is calculated based on on-time delivery rate, quality rate,
        order fulfillment rate, and response time.
      </div>
    </div>
  );
};

export default VendorPerformancePage;
