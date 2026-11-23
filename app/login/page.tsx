'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { useToastStore } from '@/store/toast-store';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function LoginPage() {
  const router = useRouter();
  const { addToast } = useToastStore();

  const [email, setEmail] = useState('elena.vance@example.com');
  const [password, setPassword] = useState('password123');
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!email || !email.includes('@')) errs.email = 'Valid email is required';
    if (!password || password.length < 6) errs.password = 'Password must be at least 6 characters';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    addToast('Welcome back, Elena Vance. Access granted to VELORA.', 'success');
    router.push('/account');
  };

  const handleForgotPassword = (e: FormEvent) => {
    e.preventDefault();
    if (!forgotEmail || !forgotEmail.includes('@')) {
      addToast('Please enter a valid email address.', 'error');
      return;
    }
    setShowForgotModal(false);
    addToast('Password reset instructions dispatched to your email.', 'info');
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-md mx-auto">
        <Breadcrumbs items={[{ label: 'Sign In' }]} />

        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-10 shadow-xs my-8 space-y-6">
          <div className="text-center space-y-1">
            <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block">
              Private Client Salon
            </span>
            <h1 className="font-serif text-3xl font-normal text-on-surface">Sign In</h1>
            <p className="text-xs text-secondary font-light">
              Enter your credentials to access your orders and saved wishlist.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div>
              <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className="w-full border border-surface-variant rounded py-3 pl-10 pr-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              {errors.email && <p className="text-rose-600 text-[11px] mt-1">{errors.email}</p>}
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="uppercase tracking-wider font-semibold text-on-surface">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-secondary hover:text-black underline text-[11px]"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-surface-variant rounded py-3 pl-10 pr-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              {errors.password && <p className="text-rose-600 text-[11px] mt-1">{errors.password}</p>}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="remember"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 accent-black"
              />
              <label htmlFor="remember" className="text-secondary cursor-pointer select-none">
                Remember this terminal for 30 days
              </label>
            </div>

            <button
              type="submit"
              className="w-full bg-primary hover:bg-[#252525] text-white py-3.5 rounded uppercase tracking-widest font-semibold transition-colors shadow-sm flex items-center justify-center gap-2 mt-4"
            >
              <span>Access Account</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="text-center pt-4 border-t border-surface-variant/60 text-xs text-secondary">
            <span>New to VELORA? </span>
            <Link href="/register" className="font-semibold text-black underline hover:text-secondary">
              Create an Atelier Account
            </Link>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF8F5] p-6 rounded-lg max-w-sm w-full border border-surface-variant space-y-4">
            <h3 className="font-serif text-lg font-medium text-on-surface">Reset Password</h3>
            <p className="text-xs text-secondary font-light">
              Enter your email address and our security concierge will issue a secure link.
            </p>
            <form onSubmit={handleForgotPassword} className="space-y-3 text-xs">
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="elena.vance@example.com"
                className="w-full border border-surface-variant rounded p-3 bg-white focus:outline-none focus:border-black"
              />
              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="px-4 py-2 border border-surface-variant rounded text-secondary hover:text-black"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-white rounded font-medium hover:bg-[#252525]"
                >
                  Send Reset Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
