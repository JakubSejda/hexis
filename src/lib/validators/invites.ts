import { z } from 'zod'
import { emailSchema, passwordSchema } from '@/lib/validation'

export const inviteCreateSchema = z.object({
  note: z
    .string()
    .trim()
    .max(120, 'Poznámka může mít nejvýš 120 znaků')
    .optional()
    .transform((s) => s || null),
})

export const inviteAccountSchema = z.object({
  name: z.string().trim().min(1, 'Jméno je povinné').max(100, 'Jméno může mít nejvýš 100 znaků'),
  email: emailSchema,
  password: passwordSchema.max(200, 'Heslo může mít nejvýš 200 znaků'),
})

export type InviteAccount = z.infer<typeof inviteAccountSchema>
