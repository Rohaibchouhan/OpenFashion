'use client';

import { X } from 'lucide-react';

export interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  category?: string;
}

export default function SizeGuideModal({ isOpen, onClose, category = 'clothing' }: SizeGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div
        className="relative bg-[#FAF8F5] w-full max-w-2xl rounded-lg shadow-2xl p-6 md:p-8 border border-surface-variant my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close size guide"
          className="absolute top-4 right-4 p-2 text-secondary hover:text-black rounded-full hover:bg-surface-container transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <span className="text-xs uppercase tracking-widest text-secondary font-medium">Measurement Standard</span>
          <h3 className="text-2xl font-serif text-on-surface font-medium mt-1">VELORA Size & Fit Guide</h3>
          <p className="text-xs text-secondary mt-1 font-light">All measurements are in inches and centimeters for tailored garment accuracy.</p>
        </div>

        {/* Clothing Table */}
        <div className="overflow-x-auto mb-6">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-surface-variant bg-surface-container-low text-on-surface font-medium uppercase tracking-wider">
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3">UK / US</th>
                <th className="py-2.5 px-3">EU</th>
                <th className="py-2.5 px-3">Chest (in/cm)</th>
                <th className="py-2.5 px-3">Waist (in/cm)</th>
                <th className="py-2.5 px-3">Hips (in/cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant/60 font-light text-secondary">
              <tr>
                <td className="py-2.5 px-3 font-medium text-on-surface">XS</td>
                <td className="py-2.5 px-3">34 / 2</td>
                <td className="py-2.5 px-3">44 / 34</td>
                <td className="py-2.5 px-3">34-36&quot; / 86-91cm</td>
                <td className="py-2.5 px-3">28-30&quot; / 71-76cm</td>
                <td className="py-2.5 px-3">35-37&quot; / 89-94cm</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-on-surface">S</td>
                <td className="py-2.5 px-3">36 / 4</td>
                <td className="py-2.5 px-3">46 / 36</td>
                <td className="py-2.5 px-3">36-38&quot; / 91-96cm</td>
                <td className="py-2.5 px-3">30-32&quot; / 76-81cm</td>
                <td className="py-2.5 px-3">37-39&quot; / 94-99cm</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-on-surface">M</td>
                <td className="py-2.5 px-3">38 / 6</td>
                <td className="py-2.5 px-3">48 / 38</td>
                <td className="py-2.5 px-3">38-40&quot; / 96-101cm</td>
                <td className="py-2.5 px-3">32-34&quot; / 81-86cm</td>
                <td className="py-2.5 px-3">39-41&quot; / 99-104cm</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-on-surface">L</td>
                <td className="py-2.5 px-3">40 / 8</td>
                <td className="py-2.5 px-3">50 / 40</td>
                <td className="py-2.5 px-3">40-42&quot; / 101-106cm</td>
                <td className="py-2.5 px-3">34-36&quot; / 86-91cm</td>
                <td className="py-2.5 px-3">41-43&quot; / 104-109cm</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-on-surface">XL</td>
                <td className="py-2.5 px-3">42 / 10</td>
                <td className="py-2.5 px-3">52 / 42</td>
                <td className="py-2.5 px-3">42-44&quot; / 106-112cm</td>
                <td className="py-2.5 px-3">36-38&quot; / 91-96cm</td>
                <td className="py-2.5 px-3">43-45&quot; / 109-114cm</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="bg-surface-container-low p-4 rounded text-xs text-secondary leading-relaxed border border-surface-variant/40">
          <p className="font-medium text-on-surface mb-1">Tailored Concierge Assistance</p>
          <p>
            If you fall between sizes or require bespoke guidance regarding shoulder drop and sleeve lengths, our sartorial advisors are available via live chat or concierge email.
          </p>
        </div>
      </div>
    </div>
  );
}
