/**
 * HTTP routes for sign-up, email verification and sign-in.
 * They only translate HTTP <-> the account service; the rules live in the service.
 * `limits` (middleware/rate-limit.js) caps how often one phone can call them; tests may leave it out.
 */
import { Router } from 'express';

const pass = (req, res, next) => next();

export function createAuthRouter(accounts, limits = {}) {
  const router = Router();
  const { signUp = pass, signIn = pass, codes = pass } = limits;

  router.post('/sign-up', signUp, async (req, res) => {
    res.status(201).json(await accounts.signUp(req.body ?? {}));
  });

  router.post('/verify-otp', codes, async (req, res) => {
    res.json(await accounts.verifyEmail(req.body ?? {}));
  });

  router.post('/resend-otp', codes, async (req, res) => {
    res.json(await accounts.resendCode(req.body ?? {}));
  });

  router.post('/sign-in', signIn, async (req, res) => {
    res.json(await accounts.signIn(req.body ?? {}));
  });

  // Admin two-factor sign-in: the emailed code, and "Resend".
  router.post('/verify-sign-in', codes, async (req, res) => {
    res.json(await accounts.verifySignIn(req.body ?? {}));
  });

  router.post('/resend-sign-in-code', codes, async (req, res) => {
    res.json(await accounts.resendSignInCode(req.body ?? {}));
  });

  return router;
}
