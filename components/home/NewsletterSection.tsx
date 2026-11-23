'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { useToastStore } from '@/store/toast-store';

export default function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const { addToast } = useToastStore();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      addToast('Please enter a valid email address.', 'error');
      return;
    }
    setSubscribed(true);
    addToast('You have joined the VELORA Circle. Your 15% voucher is on its way.', 'success');
  };

  return (
    <section className="w-full bg-[#181818] text-[#FAF8F5] py-20 lg:py-24 border-t border-surface-variant/20">
      <div className="w-full px-5 md:px-10 lg:px-16 text-center max-w-2xl mx-auto">
        <span className="text-xs uppercase tracking-[0.25em] text-amber-200/90 font-medium block mb-3">
          The Private Salon
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight mb-4 text-[#FAF8F5]">
          Join Our Newsletter
        </h2>
        <p className="text-xs sm:text-sm text-white/75 font-light leading-relaxed mb-8">
          Subscribers receive 15% off their inaugural acquisition, seasonal private lookbooks, and invitations to intimate atelier preview trunk shows.
        </p>

        {subscribed ? (
          <div className="bg-white/10 backdrop-blur-md p-4 rounded text-xs text-amber-100 flex items-center justify-center gap-2 border border-white/20">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Thank you for subscribing. Use code <strong>VELORA15</strong> at checkout.</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="YOUR EMAIL ADDRESS"
              className="flex-1 bg-white/10 border border-white/20 px-5 py-3.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-white rounded sm:rounded-r-none tracking-wider"
            />
            <button
              type="submit"
              className="bg-white text-black hover:bg-[#FAF8F5] px-7 py-3.5 text-xs uppercase tracking-widest font-semibold rounded sm:rounded-l-none transition-colors shrink-0"
            >
              Subscribe
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
