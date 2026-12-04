import { z } from 'zod';

export const CaseCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  question: z.string().trim().min(5).max(2_000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  evidenceIds: z.array(z.string().uuid()).max(100).optional(),
}).strict();

export const CaseUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  question: z.string().trim().min(5).max(2_000).optional(),
  status: z.enum(['OPEN', 'MONITORING', 'CLOSED']).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  evidenceIds: z.array(z.string().uuid()).max(100).optional(),
  addNote: z.object({
    kind: z.enum(['note', 'hypothesis', 'assessment']),
    text: z.string().trim().min(2).max(5_000),
  }).strict().optional(),
}).strict().refine(v => Object.keys(v).length > 0, { message: 'Al menos un campo es obligatorio' });

export const CaseIdSchema = z.string().uuid();
