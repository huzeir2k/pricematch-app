/**
 * Tests for role checks. The User model is replaced with a stub so no
 * database is needed.
 */

import { jest } from '@jest/globals';

const findById = jest.fn();
jest.unstable_mockModule('../../src/models/User.js', () => ({ default: { findById } }));

const { requireRole, requireAdmin, requireOwnership } = await import('../../src/middleware/rbac.js');

const response = () => {
  const res = {};
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
};

const run = async (middleware, req) => {
  const res = response();
  let calledNext = false;
  await middleware(req, res, () => {
    calledNext = true;
  });
  return { req, res, calledNext };
};

beforeEach(() => findById.mockReset());

describe('requireRole', () => {
  it('lets a user with an allowed role through and attaches the user', async () => {
    const user = { _id: 'u1', role: 'moderator' };
    findById.mockResolvedValue(user);
    const { req, calledNext } = await run(requireRole('admin', 'moderator'), { userId: 'u1' });
    expect(findById).toHaveBeenCalledWith('u1');
    expect(calledNext).toBe(true);
    expect(req.user).toBe(user);
  });

  it('answers 403 for a role that is not allowed', async () => {
    findById.mockResolvedValue({ _id: 'u1', role: 'user' });
    const { res, calledNext } = await run(requireRole('admin'), { userId: 'u1' });
    expect(calledNext).toBe(false);
    expect(res.statusCode).toBe(403);
  });

  it('treats a user without a role as a plain user', async () => {
    findById.mockResolvedValue({ _id: 'u1' });
    const allowed = await run(requireRole('user'), { userId: 'u1' });
    const denied = await run(requireAdmin, { userId: 'u1' });
    expect(allowed.calledNext).toBe(true);
    expect(denied.res.statusCode).toBe(403);
  });

  it('answers 401 when the user no longer exists', async () => {
    findById.mockResolvedValue(null);
    const { res, calledNext } = await run(requireAdmin, { userId: 'gone' });
    expect(calledNext).toBe(false);
    expect(res.statusCode).toBe(401);
  });
});

describe('requireOwnership', () => {
  it('takes the resource id from the route or the body', async () => {
    const fromParams = await run(requireOwnership('couponId'), { params: { couponId: 'c1' }, body: {} });
    const fromBody = await run(requireOwnership('couponId'), { params: {}, body: { couponId: 'c2' } });
    expect(fromParams.req.resourceId).toBe('c1');
    expect(fromBody.req.resourceId).toBe('c2');
    expect(fromParams.calledNext && fromBody.calledNext).toBe(true);
  });

  it('answers 400 without a resource id', async () => {
    const { res, calledNext } = await run(requireOwnership('couponId'), { params: {}, body: {} });
    expect(calledNext).toBe(false);
    expect(res.statusCode).toBe(400);
  });
});
