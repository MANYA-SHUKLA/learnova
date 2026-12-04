import { z } from 'zod';
import { REGEX } from '@learnova/constants';

const objectIdField = z.string().regex(REGEX.OBJECT_ID, 'Invalid ObjectId');

export const supportMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

export const supportAlertListQuerySchema = z.object({
  status: z.enum(['new', 'acknowledged']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const supportAlertIdParamsSchema = z.object({
  alertId: objectIdField,
});

export type SupportMessageInput = z.infer<typeof supportMessageSchema>;
export type SupportAlertListQuery = z.infer<typeof supportAlertListQuerySchema>;
