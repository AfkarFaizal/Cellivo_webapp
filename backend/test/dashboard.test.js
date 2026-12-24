import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startDb, stopDb, resetDb } from './helpers.js';
import { addStaff, api, signup } from './api.js';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

describe('dashboard summary', () => {
  it('returns the customer count for the selected period and marks absent modules unavailable', async () => {
    const owner = await signup('dashboard-summary@test.lk');
    await api('post', '/api/customers', owner.token).send({ name: 'Current customer', phone: '0771111111' }).expect(201);

    const response = await api('get', '/api/dashboard/summary?startDate=2000-01-01&endDate=2099-12-31', owner.token).expect(200);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body.data.customerBase).toBe(1);
    expect(response.body.data.revenue).toBeNull();
    expect(response.body.data.orders).toBeNull();
    expect(response.body.data.pendingPayments).toBeNull();
    expect(response.body.data.listedProducts).toBeNull();
    expect(response.body.data.lowStock).toBeNull();
    expect(response.body.data.monthlyHistory).toHaveLength(3);
    expect(response.body.data.monthlyHistory.every((month) => /^\d{4}-\d{2}$/.test(month.month) && Number.isFinite(month.customerAcquisitions))).toBe(true);
    expect(response.body.data.monthlyHistory.at(-1).customerAcquisitions).toBe(1);
    expect(response.body.data.unavailableMetrics).toContain('revenue');
    expect(response.body.data.unavailableMetrics).not.toContain('monthlyHistory');
  });

  it('requires dashboard access and a valid ordered date range', async () => {
    const owner = await signup('dashboard-summary-validation@test.lk');
    await api('get', '/api/dashboard/summary').expect(401);
    await api('get', '/api/dashboard/summary?startDate=not-a-date&endDate=2026-01-01', owner.token).expect(400);
    await api('get', '/api/dashboard/summary?startDate=2026-02-01&endDate=2026-01-01', owner.token).expect(400);
    await api('get', '/api/dashboard/summary?startDate=2026-02-30&endDate=2026-03-01', owner.token).expect(400);
  });

  it('does not expose customer counts to a dashboard user without customer view permission', async () => {
    const owner = await signup('dashboard-summary-cashier@test.lk');
    const technician = await addStaff(owner, 'technician', 'dashboard-tech@test.lk');
    const response = await api('get', '/api/dashboard/summary?startDate=2000-01-01&endDate=2099-12-31', technician.token).expect(200);
    expect(response.body.data.customerBase).toBeNull();
    expect(response.body.data.unavailableMetrics).toContain('customerBase');
    expect(response.body.data.monthlyHistory).toBeNull();
  });
});
