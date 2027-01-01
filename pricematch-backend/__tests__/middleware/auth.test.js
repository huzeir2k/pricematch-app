/**
 * Tests for the JWT middleware: verifyToken and optionalAuth.
 */

import jwt from 'jsonwebtoken';
import { verifyToken, optionalAuth } from '../../src/middleware/auth.js';

const USER = { userId: '507f1f77bcf86cd799439011', email: 'user@example.com' };

const sign = (payload = USER, secret = process.env.JWT_SECRET, options = { expiresIn: '1h' }) =>
  jwt.sign(payload, secret, options);

const request = (token) => ({ headers: token ? { authorization: `Bearer ${token}` } : {} });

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

const run = (middleware, req) => {
  const res = response();
  let calledNext = false;
  middleware(req, res, () => {
    calledNext = true;
  });
  return { req, res, calledNext };
};

describe('verifyToken', () => {
  it('lets a valid token through and records who the user is', () => {
    const { req, res, calledNext } = run(verifyToken, request(sign()));
    expect(calledNext).toBe(true);
    expect(res.statusCode).toBeUndefined();
    expect(req.userId).toBe(USER.userId);
    expect(req.userEmail).toBe(USER.email);
  });

  it('answers 401 when there is no token', () => {
    const { res, calledNext } = run(verifyToken, request());
    expect(calledNext).toBe(false);
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ error: 'No token provided' });
  });

  it('answers 401 for a token signed with another secret', () => {
    const token = sign(USER, 'a-different-secret-that-is-long-enough');
    const { req, res, calledNext } = run(verifyToken, request(token));
    expect(calledNext).toBe(false);
    expect(res.statusCode).toBe(401);
    expect(req.userId).toBeUndefined();
  });

  it('answers 401 for an expired token', () => {
    const token = sign({ ...USER, exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET, {});
    const { res, calledNext } = run(verifyToken, request(token));
    expect(calledNext).toBe(false);
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid or expired token' });
  });

  it('answers 401 for a malformed header', () => {
    const { res, calledNext } = run(verifyToken, { headers: { authorization: 'Bearer not-a-jwt' } });
    expect(calledNext).toBe(false);
    expect(res.statusCode).toBe(401);
  });
});

describe('optionalAuth', () => {
  it('records the user when the token is valid', () => {
    const { req, calledNext } = run(optionalAuth, request(sign()));
    expect(calledNext).toBe(true);
    expect(req.userId).toBe(USER.userId);
  });

  it('carries on without a user when there is no token', () => {
    const { req, res, calledNext } = run(optionalAuth, request());
    expect(calledNext).toBe(true);
    expect(res.statusCode).toBeUndefined();
    expect(req.userId).toBeUndefined();
  });

  it('carries on without a user when the token is invalid', () => {
    const { req, res, calledNext } = run(optionalAuth, request('not-a-jwt'));
    expect(calledNext).toBe(true);
    expect(res.statusCode).toBeUndefined();
    expect(req.userId).toBeUndefined();
  });
});
