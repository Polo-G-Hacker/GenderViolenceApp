/**
 * HTTP routes for sign-up and email verification.
 * They only translate HTTP <-> the account service; the rules live in the service.
 */
import { Router } from 'express';

export function createAuthRouter(accounts) {
  const router = Router();

  router.post('/sign-up', async (req, res) => {
    res.status(201).json(await accounts.signUp(req.body ?? {}));
  });

  router.post('/verify-otp', async (req, res) => {
    res.json(await accounts.verifyEmail(req.body ?? {}));
  });

  router.post('/resend-otp', async (req, res) => {
    res.json(await accounts.resendCode(req.body ?? {}));
  });

  router.post('/sign-in', async (req, res) => {
    res.json(await accounts.signIn(req.body ?? {}));
  });

  // Admin two-factor sign-in: the emailed code, and "Resend".
  router.post('/verify-sign-in', async (req, res) => {
    res.json(await accounts.verifySignIn(req.body ?? {}));
  });

  router.post('/resend-sign-in-code', async (req, res) => {
    res.json(await accounts.resendSignInCode(req.body ?? {}));
  });

  return router;
}
