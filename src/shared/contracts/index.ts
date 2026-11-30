import { z } from 'zod';

export const normalizePhone = (value: string) =>
  value.replace(/[\s()-]/g, '').replace(/^\+591/, '');
export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .pipe(
    z.string().regex(/^[67]\d{7}$/, 'Escribe los 8 dígitos de tu celular, empezando por 6 o 7.'),
  );
export const challengeInput = z.object({ phone: phoneSchema });
export const verifyInput = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/, 'Completa los 6 dígitos del código.')),
  remember: z.boolean().default(false),
});
export const reportInput = z.object({
  invoiceId: z.string().min(1),
  description: z
    .string()
    .trim()
    .min(1, 'Escribe una descripción para continuar.')
    .max(300, 'Usa como máximo 300 caracteres.'),
  submissionKey: z.uuid(),
});
export const queryInput = z.object({
  q: z.string().trim().max(80).default(''),
  status: z.enum(['all', 'pending', 'paid']).default('all'),
  sort: z.enum(['newest', 'oldest']).default('newest'),
});
export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const consumptionInput = z
  .object({
    from: periodSchema.default('2026-03'),
    to: periodSchema.default('2026-05'),
    atypicalOnly: z.enum(['true', 'false']).default('false'),
  })
  .refine((v) => v.from <= v.to, 'El inicio debe ser anterior al fin del periodo.');
export const accountSchema = z.object({
  id: z.string(),
  serviceNumber: z.string(),
  phone: z.string(),
});
export type AccountDto = z.infer<typeof accountSchema>;
export const invoiceSchema = z.object({
  id: z.string(),
  year: z.number().int(),
  month: z.number().int(),
  previousReadingM3: z.number(),
  currentReadingM3: z.number(),
  volumeM3: z.number(),
  rateMinorPerM3: z.number(),
  totalMinor: z.number(),
  paymentStatus: z.enum(['pending', 'paid']),
  dueDate: z.string(),
  isAtypical: z.boolean(),
  previousVolumeM3: z.number().nullable(),
});
export type InvoiceDto = z.infer<typeof invoiceSchema>;
export const reportSchema = z.object({
  id: z.string(),
  invoiceId: z.string(),
  description: z.string(),
  status: z.literal('received'),
  createdAt: z.string(),
  invoice: invoiceSchema,
});
export type ReportDto = z.infer<typeof reportSchema>;
export const challengeSchema = z.object({
  expiresAt: z.string(),
  resendAt: z.string(),
  phone: z.string(),
  provider: z.literal('demo'),
});
export type ChallengeDto = z.infer<typeof challengeSchema>;
export const summarySchema = z.object({
  balanceMinor: z.number(),
  pendingCount: z.number(),
  invoiceCount: z.number(),
});
export const calculationSchema = z.object({
  invoice: invoiceSchema,
  comparison: z.array(
    z.object({
      year: z.number(),
      month: z.number(),
      volumeM3: z.number(),
      rateMinorPerM3: z.number(),
      totalMinor: z.number(),
    }),
  ),
});
export const failureSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
  }),
});
