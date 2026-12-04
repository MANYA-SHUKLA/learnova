import { Router, type RequestHandler } from 'express';
import { PERMISSIONS } from '@learnova/constants';
import {
  supportAlertIdParamsSchema,
  supportAlertListQuerySchema,
  supportMessageSchema,
} from '@learnova/validation';
import {
  authenticate,
  requirePermission,
  requireRoles,
} from '../../middlewares/auth.middleware.js';
import { tenantGuard } from '../../middlewares/scope.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as ctrl from '../../controllers/support/support.controller.js';

const supportRoutes = Router();

const studentAuth = [
  authenticate({ required: true }),
  tenantGuard(),
  requireRoles('student'),
] as RequestHandler[];

const adminAuth = [
  authenticate({ required: true }),
  tenantGuard(),
  requirePermission(PERMISSIONS.INSTITUTION_READ),
] as RequestHandler[];

supportRoutes.get('/support/thread', ...studentAuth, ctrl.getThread);
supportRoutes.delete('/support/thread', ...studentAuth, ctrl.deleteThread);
supportRoutes.post(
  '/support/messages',
  ...studentAuth,
  validate(supportMessageSchema),
  ctrl.sendMessage,
);

supportRoutes.get(
  '/support/alerts',
  ...adminAuth,
  validate(supportAlertListQuerySchema, 'query'),
  ctrl.listAlerts,
);
supportRoutes.patch(
  '/support/alerts/:alertId/acknowledge',
  ...adminAuth,
  validate(supportAlertIdParamsSchema, 'params'),
  ctrl.acknowledgeAlert,
);

export default supportRoutes;
