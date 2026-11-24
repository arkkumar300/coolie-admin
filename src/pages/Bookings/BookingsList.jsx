import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {FiEye, FiSearch, FiCalendar, FiClock, FiUser, FiTool,FiRefreshCw, FiXCircle, FiCheckCircle, FiMapPin, FiCreditCard,FiTruck, FiUserCheck} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../api';
import Loader from '../../components/Common/Loader';
import Pagination from '../../components/Common/Pagination';

// ---------- Helpers ----------
const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount || 0);

const formatDate = (dateString) => {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
};

const formatTime = (timeString) => {
  if (!timeString) return '—';
  // scheduledTime is TIME -> "HH:mm:ss" or "HH:mm"
  const [h, m] = timeString.split(':');
  const hour = Number(h);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${m} ${suffix}`;
};

const getStatusBadge = (status) => {
  const s = status?.toLowerCase() || '';
  switch (s) {
    case 'completed':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'cancelled':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'postponed':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'in-progress':
    case 'on-the-way':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'assigned':
    case 'accepted':
    case 'arrived':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    case 'payment-paid':
    case 'payment-pending':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'pending':
      return 'bg-green-100 text-amber-800 border-amber-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

// Tabs must match statuses the API can return (paymentStatus is forced to 'paid')
const STATUS_TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'payment-paid', label: 'Payment Paid' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'on-the-way', label: 'On The Way' },
  { key: 'arrived', label: 'Arrived' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'payment-pending', label: 'Payment Pending' },
  { key: 'postponed', label: 'Postponed' },
  { key: 'cancelled', label: 'Cancelled' },
];

// Default date inputs = current month
const toInputDate = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};
const getDefaultFromDate = () => {
  const now = new Date();
  return toInputDate(new Date(now.getFullYear(), now.getMonth(), 1));
};
const getDefaultToDate = () => toInputDate(new Date());

const BookingsList = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    status: 'payment-paid', // API default
    search: '',
    fromDate: getDefaultFromDate(),
    toDate: getDefaultToDate(),
  });

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
  });

  useEffect(() => {
    fetchBookings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.page, filters.status, filters.fromDate, filters.toDate]);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const response = await api.get('/bookings', {
        params: {
          page: filters.page,
          limit: filters.limit,
          status: filters.status || undefined,
          fromDate: filters.fromDate || undefined,
          toDate: filters.toDate || undefined,
          // NOTE: API doesn't document a `search` param — safe to send, backend can ignore
          search: filters.search || undefined,
        },
      });

      // API returns { success, data: { items, currentPage, totalPages, totalItems, itemsPerPage } }
      const data = response?.data?.data || {};
      setBookings(data.items || []);
      setPagination({
        currentPage: data.currentPage || 1,
        totalPages: data.totalPages || 1,
        totalItems: data.totalItems || 0,
        itemsPerPage: data.itemsPerPage || 10,
      });
    } catch (error) {
      console.error('Fetch bookings error:', error);
      toast.error(error?.response?.data?.message || 'Failed to fetch bookings');
      setBookings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, page: 1 }));
    fetchBookings();
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchBookings();
  };

  const handlePageChange = (page) => setFilters((prev) => ({ ...prev, page }));

  const handleTabChange = (statusKey) => {
    if (filters.status === statusKey) return;
    setFilters((prev) => ({ ...prev, status: statusKey, page: 1 }));
  };

  const handleDateChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value, page: 1 }));
  };

  const resetDates = () => {
    setFilters((prev) => ({
      ...prev,
      fromDate: getDefaultFromDate(),
      toDate: getDefaultToDate(),
      page: 1,
    }));
  };

  if (loading && bookings.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Bookings</h2>
          <p className="text-gray-500">Paid bookings — manage assignments, schedules and status</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
        >
          <FiRefreshCw className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Status Tabs */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-2 pt-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {STATUS_TABS.map((tab) => {
            const isActive = filters.status === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`whitespace-nowrap px-4 py-3 text-sm font-semibold rounded-t-lg transition-colors border-b-2 ${
                  isActive
                    ? 'text-primary-600 border-primary-500 bg-primary-50/40'
                    : 'text-gray-500 border-transparent hover:text-gray-800 hover:bg-gray-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters: Search + Date Range */}
      <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
          {/* Search */}
          <form onSubmit={handleSearch} className="relative lg:col-span-2">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search booking ID or customer..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none transition"
            />
          </form>

          {/* From Date */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
              From Date
            </label>
            <input
              type="date"
              value={filters.fromDate}
              max={filters.toDate || undefined}
              onChange={(e) => handleDateChange('fromDate', e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none transition"
            />
          </div>

          {/* To Date */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
              To Date
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={filters.toDate}
                min={filters.fromDate || undefined}
                onChange={(e) => handleDateChange('toDate', e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none transition"
              />
              <button
                type="button"
                onClick={resetDates}
                title="Reset to current month"
                className="px-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50"
              >
                <FiRefreshCw />
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center mt-4 text-sm text-gray-500">
          <span>
            Range: <strong>{filters.fromDate || '—'}</strong> → <strong>{filters.toDate || '—'}</strong>
          </span>
          <span>
            Total Bookings: <span className="font-bold text-gray-900">{pagination.totalItems}</span>
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Booking / Customer</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Service</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Schedule</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Amount / Payment</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Worker</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-5 py-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bookings.map((booking) => {
                const serviceName = booking?.Service?.name || booking?.details?.serviceName || 'Unknown Service';
                const categoryName = booking?.Service?.Category?.name || booking?.details?.categoryName || '—';
                const customerName = booking?.User?.name || 'Unknown User';
                const customerMobile = booking?.User?.mobile || '—';

                // Jobs -> Worker -> User
                const job = Array.isArray(booking?.Jobs) ? booking.Jobs[0] : booking?.Job;
                const workerName = job?.Worker?.User?.name || null;
                const workerMobile = job?.Worker?.User?.mobile || null;

                // Payment
                const payment = Array.isArray(booking?.Payments) ? booking.Payments[0] : booking?.Payment;
                const paymentStatus = booking?.paymentStatus || payment?.status || 'pending';

                return (
                  <tr key={booking.id} className="hover:bg-gray-50 transition">
                    {/* Booking & Customer */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center shrink-0">
                          <FiUser className="text-primary-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">#{booking.id} — {customerName}</p>
                          <p className="text-xs text-gray-500">{customerMobile}</p>
                          {booking.address && (
                            <p className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                              <FiMapPin className="shrink-0" />
                              <span className="truncate max-w-[220px]">{booking.address}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Service */}
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-800 flex items-center gap-1.5">
                        <FiTool className="text-gray-400" />
                        {serviceName}
                      </p>
                      <p className="text-xs text-gray-500">{categoryName}</p>
                      {booking?.details?.billingBasis && (
                        <span className="inline-block mt-1 text-[10px] font-semibold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-sm">
                          {booking.details.billingBasis}
                        </span>
                      )}
                    </td>

                    {/* Schedule */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-sm text-gray-700 mb-1">
                        <FiCalendar className="text-gray-400" />
                        {formatDate(booking.scheduledDate)}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <FiClock className="text-gray-400" />
                        {formatTime(booking.scheduledTime)}
                      </div>
                      {booking.estimatedArrival && (
                        <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1">
                          <FiTruck className="shrink-0" />
                          ETA {formatDate(booking.estimatedArrival)}
                        </p>
                      )}
                    </td>

                    {/* Amount / Payment */}
                    <td className="px-5 py-4">
                      <p className="font-bold text-gray-900">{formatCurrency(booking.totalAmount)}</p>
                      <p
                        className={`text-xs font-semibold ${
                          paymentStatus === 'paid'
                            ? 'text-emerald-600'
                            : paymentStatus === 'failed'
                            ? 'text-red-600'
                            : paymentStatus === 'refunded'
                            ? 'text-purple-600'
                            : 'text-amber-600'
                        }`}
                      >
                        <FiCreditCard className="inline mr-1" />
                        {paymentStatus?.toUpperCase()}
                      </p>
                    </td>

                    {/* Worker */}
                    <td className="px-5 py-4">
                      {workerName ? (
                        <div>
                          <p className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                            <FiUserCheck className="text-emerald-500" />
                            {workerName}
                          </p>
                          <p className="text-xs text-gray-500">{workerMobile || '—'}</p>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-gray-400 italic">Unassigned</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${getStatusBadge(
                          booking.status
                        )}`}
                      >
                        {booking.status?.replace(/-/g, ' ')}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/bookings/${booking.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-primary-200 hover:text-primary-600"
                      >
                        <FiEye />
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {bookings.length === 0 && (
          <div className="py-16 text-center">
            <FiCalendar className="mx-auto text-4xl text-gray-300" />
            <h3 className="mt-3 font-semibold text-gray-800">No bookings found</h3>
            <p className="mt-1 text-sm text-gray-500">
              Try adjusting the status tab or date range.
            </p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <span className="text-sm text-gray-500">
            Showing page {pagination.currentPage} of {pagination.totalPages}
          </span>
          <Pagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  );
};

export default BookingsList;