import { z } from 'zod'
import { passwordSchema } from '@/lib/validation'

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Zadej současné heslo').max(200, 'Heslo nesouhlasí'),
  password: passwordSchema,
})

export const accountDeleteSchema = passwordChangeSchema.pick({ currentPassword: true })

export const passwordResetSchema = z.object({ password: passwordSchema })
