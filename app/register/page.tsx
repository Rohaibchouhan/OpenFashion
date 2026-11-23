'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, User, Mail, Phone, Lock } from 'lucide-react';
import { useToastStore } from '@/store/toast-store';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function RegisterPage() {
  const router = useRouter();
  const { addToast } = useToastStore();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!formData.fullName.trim() || formData.fullName.length < 2) {
      errs.fullName = 'Full legal name is required';
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      errs.email = 'Valid email address is required';
    }
    if (!formData.phone.trim() || formData.phone.length < 7) {
      errs.phone = 'Valid telephone contact is required';
    }
    if (!formData.password || formData.password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }
    if (formData.password !== formData.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    if (!formData.agreeTerms) {
      errs.agreeTerms = 'You must accept the terms & privacy charter';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    addToast(`Account established for ${formData.fullName}. Welcome to VELORA.`, 'success');
    router.push('/account');
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-md mx-auto">
        <Breadcrumbs items={[{ label: 'Create Account' }]} />

        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-10 shadow-xs my-8 space-y-6">
          <div className="text-center space-y-1">
            <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block">
              Atelier Membership
            </span>
            <h1 className="font-serif text-3xl font-normal text-on-surface">Create Account</h1>
            <p className="text-xs text-secondary font-light">
              Join the private circle to enjoy bespoke lookbooks and priority shipping.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4 text-xs">
            <div>
              <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                Full Legal Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="e.g. Julian Sterling"
                  className="w-full border border-surface-variant rounded py-3 pl-10 pr-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              {errors.fullName && <p className="text-rose-600 text-[11px] mt-1">{errors.fullName}</p>}
            </div>

            <div>
              <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="julian@example.com"
                  className="w-full border border-surface-variant rounded py-3 pl-10 pr-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              {errors.email && <p className="text-rose-600 text-[11px] mt-1">{errors.email}</p>}
            </div>

            <div>
              <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                Telephone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+1 (555) 019-2831"
                  className="w-full border border-surface-variant rounded py-3 pl-10 pr-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              {errors.phone && <p className="text-rose-600 text-[11px] mt-1">{errors.phone}</p>}
            </div>

            <div>
              <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="At least 6 characters"
                  className="w-full border border-surface-variant rounded py-3 pl-10 pr-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              {errors.password && <p className="text-rose-600 text-[11px] mt-1">{errors.password}</p>}
            </div>

            <div>
              <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  placeholder="Repeat password"
                  className="w-full border border-surface-variant rounded py-3 pl-10 pr-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              {errors.confirmPassword && (
                <p className="text-rose-600 text-[11px] mt-1">{errors.confirmPassword}</p>
              )}
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.agreeTerms}
                  onChange={(e) => setFormData({ ...formData, agreeTerms: e.target.checked })}
                  className="w-4 h-4 mt-0.5 accent-black"
                />
                <span className="text-secondary leading-relaxed text-[11px]">
                  I agree to the{' '}
                  <Link href="/terms" className="underline text-black">
                    Terms & Conditions
                  </Link>{' '}
                  and have read the{' '}
                  <Link href="/privacy" className="underline text-black">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {errors.agreeTerms && <p className="text-rose-600 text-[11px] mt-1">{errors.agreeTerms}</p>}
            </div>

            <button
              type="submit"
              className="w-full bg-primary hover:bg-[#252525] text-white py-3.5 rounded uppercase tracking-widest font-semibold transition-colors shadow-sm flex items-center justify-center gap-2 mt-4"
            >
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="text-center pt-4 border-t border-surface-variant/60 text-xs text-secondary">
            <span>Already have an account? </span>
            <Link href="/login" className="font-semibold text-black underline hover:text-secondary">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
