import { Router } from 'express';
import * as controller from '../controllers/authController.js';
import { limitLogin, limitPasswordChange } from '../middleware/rateLimits.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordBody,
  loginBody,
  updateProfileBody,
} from '../validators/userSchemas.js';

export const authRoutes = Router();

// The limit comes after validate, because it needs the checked email
authRoutes.post('/login', validate({ body: loginBody }), limitLogin, controller.login);
authRoutes.post('/logout', controller.logout);

authRoutes.get('/me', requireAuth, controller.getMe);
authRoutes.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileBody }),
  controller.updateMe,
);
authRoutes.patch(
  '/password',
  requireAuth,
  validate({ body: changePasswordBody }),
  limitPasswordChange,
  controller.changePassword,
);
