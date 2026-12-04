import type { NextFunction, Request, Response } from 'express';
import type { SupportAlertListQuery, SupportMessageInput } from '@learnova/validation';
import { UnauthorizedError } from '../../utils/errors/index.js';
import { sendSuccess } from '../../utils/response/index.js';
import { supportService, type SupportActor } from '../../services/support/support.service.js';

function actorFrom(req: Request): SupportActor {
  if (!req.user) throw new UnauthorizedError();
  return {
    userId: req.user.sub,
    email: req.user.email,
    institutionId: req.user.institutionId,
    role: req.user.role,
  };
}

export async function getThread(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await supportService.getThread(actorFrom(req));
    sendSuccess(res, data, { requestId: req.requestId });
  } catch (err) {
    next(err);
  }
}

export async function deleteThread(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await supportService.deleteThread(actorFrom(req));
    sendSuccess(res, data, { requestId: req.requestId });
  } catch (err) {
    next(err);
  }
}

export async function sendMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await supportService.sendMessage(actorFrom(req), req.body as SupportMessageInput);
    sendSuccess(res, data, { requestId: req.requestId });
  } catch (err) {
    next(err);
  }
}

export async function listAlerts(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await supportService.listAlerts(
      actorFrom(req),
      req.query as unknown as SupportAlertListQuery,
    );
    sendSuccess(res, { items: result.items }, { meta: result.meta, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
}

export async function acknowledgeAlert(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await supportService.acknowledgeAlert(actorFrom(req), String(req.params.alertId));
    sendSuccess(res, data, { requestId: req.requestId });
  } catch (err) {
    next(err);
  }
}
