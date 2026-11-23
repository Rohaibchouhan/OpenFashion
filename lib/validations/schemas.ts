import { z } from 'zod';

export const checkoutSchema = z.object({
  // Customer info
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().min(7, 'Please enter a valid phone number'),

  // Shipping Address
  country: z.string().min(2, 'Please select or enter your country'),
  city: z.string().min(2, 'City is required'),
  street: z.string().min(5, 'Street address is required'),
  postalCode: z.string().min(3, 'Postal code is required'),

  // Shipping Method
  shippingMethod: z.enum(['standard', 'express']),

  // Payment Selection
  paymentMethod: z.enum(['cod', 'card']),

  // Mock Card Details (if card selected)
  cardName: z.string().optional(),
  cardNumber: z.string().optional(),
  cardExpiry: z.string().optional(),
  cardCvc: z.string().optional(),
}).refine(
  (data) => {
    if (data.paymentMethod === 'card') {
      return (
        data.cardName &&
        data.cardName.length >= 2 &&
        data.cardNumber &&
        data.cardNumber.replace(/\s/g, '').length >= 15 &&
        data.cardExpiry &&
        data.cardExpiry.includes('/') &&
        data.cardCvc &&
        data.cardCvc.length >= 3
      );
    }
    return true;
  },
  {
    message: 'Please complete all card details (mock verification only)',
    path: ['cardNumber'],
  }
);

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().min(7, 'Phone number must be at least 7 digits'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Please confirm your password'),
  agreeTerms: z.literal(true, {
    message: 'You must agree to the Terms & Privacy Policy',
  }),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const newsletterSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

export const contactSchema = z.object({
  fullName: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email is required'),
  subject: z.string().min(3, 'Subject is required'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

export const trackOrderSchema = z.object({
  orderNumber: z.string().min(4, 'Please enter a valid order reference (e.g. VEL-89421)'),
  email: z.string().email('Please enter the email associated with the order'),
});

export type CheckoutFormData = z.infer<typeof checkoutSchema>;
export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type NewsletterFormData = z.infer<typeof newsletterSchema>;
export type ContactFormData = z.infer<typeof contactSchema>;
export type TrackOrderFormData = z.infer<typeof trackOrderSchema>;
