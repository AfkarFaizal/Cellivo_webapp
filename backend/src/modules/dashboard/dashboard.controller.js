import Customer from '../customers/Customer.model.js';
import { AppError } from '../../core/errors.js';
import { hasPermission } from '../../core/permissions.js';

const UNAVAILABLE_METRICS = ['revenue', 'orders', 'pendingPayments', 'listedProducts', 'lowStock'];

function parseDateRange(query) {
  const { startDate, endDate } = query;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(startDate ?? '') || !datePattern.test(endDate ?? '')) {
    throw new AppError(400, 'startDate and endDate are required in YYYY-MM-DD format', 'INVALID_DATE_RANGE');
  }
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start.toISOString().slice(0, 10) !== startDate || end.toISOString().slice(0, 10) !== endDate) {
    throw new AppError(400, 'startDate and endDate must be valid calendar dates', 'INVALID_DATE_RANGE');
  }
  if (start > end) throw new AppError(400, 'startDate must be on or before endDate', 'INVALID_DATE_RANGE');
  return { start, end };
}

export const getSummary = async (req, res) => {
  const { start, end } = parseDateRange(req.query);
  const canViewCustomers = hasPermission(req.auth.role, 'customers.view');
  let customerBase = null;
  let monthlyHistory = null;
  if (canViewCustomers) {
    const now = new Date();
    const currentDay = now.getUTCDate();
    const monthStart = new Date(now);
    monthStart.setUTCHours(0, 0, 0, 0);
    monthStart.setUTCDate(1);
    const months = [2, 1, 0].map((offset) => {
      const first = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() - offset, 1));
      const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
      const comparisonEndDay = Math.min(currentDay, lastDay);
      const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), comparisonEndDay + 1) - 1);
      return {
        first,
        last,
        month: first.toISOString().slice(0, 7),
      };
    });
    const [rangeCount, historyCounts] = await Promise.all([
      Customer.countDocuments({ isArchived: false, createdAt: { $gte: start, $lte: end } }),
      Promise.all(months.map(({ first, last }) => Customer.countDocuments({ isArchived: false, createdAt: { $gte: first, $lte: last } }))),
    ]);
    customerBase = rangeCount;
    monthlyHistory = months.map(({ month }, index) => ({ month, customerAcquisitions: historyCounts[index] }));
  }
  res.set('Cache-Control', 'private, no-store');
  res.json({
    success: true,
    data: {
      customerBase,
      revenue: null,
      orders: null,
      pendingPayments: null,
      listedProducts: null,
      lowStock: null,
      unavailableMetrics: canViewCustomers ? UNAVAILABLE_METRICS : [...UNAVAILABLE_METRICS, 'customerBase', 'monthlyHistory'],
      // Customer acquisitions are compared over matching month-to-date windows.
      monthlyHistoryPeriod: 'month-to-date',
      monthlyHistory,
    },
  });
};
