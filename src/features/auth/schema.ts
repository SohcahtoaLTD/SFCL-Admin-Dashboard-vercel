import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  .refine((value) => /[A-Za-z]/.test(value), 'Must contain a letter')
  .refine((value) => /\d/.test(value), 'Must contain a number')
  .refine((value) => value.length >= 8, 'Must be 8+ characters')
  .refine((value) => /[^A-Za-z0-9]/.test(value), 'Must contain a special character');

export const loginSchema = z.object({
  email: z.email('Enter a valid work email address'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const resetEmailSchema = z.object({
  email: z.email('Enter a valid work email address'),
});

export type ResetEmailFormValues = z.infer<typeof resetEmailSchema>;

export const otpSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

export type OtpFormValues = z.infer<typeof otpSchema>;

export const setPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((values) => values.confirmPassword === values.password, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export type SetPasswordFormValues = z.infer<typeof setPasswordSchema>;
