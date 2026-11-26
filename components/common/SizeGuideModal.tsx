'use client';

import { X } from 'lucide-react';

export interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  category?: string;
  gender?: string;
}

export default function SizeGuideModal({
  isOpen,
  onClose,
  category = 'clothing',
  gender = 'all',
}: SizeGuideModalProps) {
  if (!isOpen) return null;

  const normalizedCategory = category.toLowerCase();
  const normalizedGender = gender.toLowerCase();
  const isFootwear = normalizedCategory.includes('footwear') || normalizedCategory.includes('shoe');
  const isAccessories = normalizedCategory.includes('accessories');
  const isWomen = normalizedCategory === 'women' || normalizedGender === 'women';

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
          <span className="text-xs uppercase tracking-widest text-secondary font-medium">
            {isFootwear
              ? 'Footwear Sizing'
              : isAccessories
              ? 'Accessories Sizing'
              : isWomen
              ? "Women's Clothing Sizing"
              : "Men's Clothing Sizing"}
          </span>
          <h3 className="text-2xl font-serif text-on-surface font-medium mt-1">VELORA Size & Fit Guide</h3>
          <p className="text-xs text-secondary mt-1 font-light">
            {isFootwear
              ? 'Standard European footwear sizing with UK and US conversions.'
              : isAccessories
              ? 'Most accessories are crafted in standard one-size proportions unless individual sizing is specified.'
              : 'All measurements are in inches and centimeters for tailored garment accuracy.'}
          </p>
        </div>

        {/* Category-specific Table */}
        {isFootwear ? (
          <div className="overflow-x-auto mb-6">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-surface-variant bg-surface-container-low text-on-surface font-medium uppercase tracking-wider">
                  <th className="py-2.5 px-3">EU</th>
                  <th className="py-2.5 px-3">UK</th>
                  <th className="py-2.5 px-3">US (Men)</th>
                  <th className="py-2.5 px-3">US (Women)</th>
                  <th className="py-2.5 px-3">Foot Length (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant/60 font-light text-secondary">
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">EU 39</td>
                  <td className="py-2.5 px-3">5.5</td>
                  <td className="py-2.5 px-3">6.5</td>
                  <td className="py-2.5 px-3">8.5</td>
                  <td className="py-2.5 px-3">24.8 cm</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">EU 40</td>
                  <td className="py-2.5 px-3">6.5</td>
                  <td className="py-2.5 px-3">7.5</td>
                  <td className="py-2.5 px-3">9.5</td>
                  <td className="py-2.5 px-3">25.4 cm</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">EU 41</td>
                  <td className="py-2.5 px-3">7.5</td>
                  <td className="py-2.5 px-3">8.5</td>
                  <td className="py-2.5 px-3">10.5</td>
                  <td className="py-2.5 px-3">26.0 cm</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">EU 42</td>
                  <td className="py-2.5 px-3">8</td>
                  <td className="py-2.5 px-3">9</td>
                  <td className="py-2.5 px-3">11</td>
                  <td className="py-2.5 px-3">26.7 cm</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">EU 43</td>
                  <td className="py-2.5 px-3">9</td>
                  <td className="py-2.5 px-3">10</td>
                  <td className="py-2.5 px-3">12</td>
                  <td className="py-2.5 px-3">27.3 cm</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">EU 44</td>
                  <td className="py-2.5 px-3">10</td>
                  <td className="py-2.5 px-3">11</td>
                  <td className="py-2.5 px-3">13</td>
                  <td className="py-2.5 px-3">28.0 cm</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : isAccessories ? (
          <div className="bg-white p-5 rounded border border-surface-variant/60 text-xs text-secondary font-light mb-6 leading-relaxed">
            Accessories are sized according to their listed product options (such as One Size or waist/ring measurements where applicable). Please check the size selector on the product page for exact availability.
          </div>
        ) : (
          <div className="overflow-x-auto mb-6">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-surface-variant bg-surface-container-low text-on-surface font-medium uppercase tracking-wider">
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">UK / US</th>
                  <th className="py-2.5 px-3">EU</th>
                  <th className="py-2.5 px-3">{isWomen ? 'Bust (in/cm)' : 'Chest (in/cm)'}</th>
                  <th className="py-2.5 px-3">Waist (in/cm)</th>
                  <th className="py-2.5 px-3">Hips (in/cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant/60 font-light text-secondary">
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">XS</td>
                  <td className="py-2.5 px-3">{isWomen ? '6 / 2' : '34 / 34'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '34' : '44'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '31-33" / 79-84cm' : '34-36" / 86-91cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '24-26" / 61-66cm' : '28-30" / 71-76cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '34-36" / 86-91cm' : '35-37" / 89-94cm'}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">S</td>
                  <td className="py-2.5 px-3">{isWomen ? '8 / 4' : '36 / 36'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '36' : '46'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '33-35" / 84-89cm' : '36-38" / 91-96cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '26-28" / 66-71cm' : '30-32" / 76-81cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '36-38" / 91-97cm' : '37-39" / 94-99cm'}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">M</td>
                  <td className="py-2.5 px-3">{isWomen ? '10 / 6' : '38 / 38'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '38' : '48'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '35-37" / 89-94cm' : '38-40" / 96-101cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '28-30" / 71-76cm' : '32-34" / 81-86cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '38-40" / 97-102cm' : '39-41" / 99-104cm'}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">L</td>
                  <td className="py-2.5 px-3">{isWomen ? '12 / 8' : '40 / 40'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '40' : '50'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '37-39" / 94-99cm' : '40-42" / 101-106cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '30-32" / 76-81cm' : '34-36" / 86-91cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '40-42" / 102-107cm' : '41-43" / 104-109cm'}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-on-surface">XL</td>
                  <td className="py-2.5 px-3">{isWomen ? '14 / 10' : '42 / 42'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '42' : '52'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '39-41" / 99-104cm' : '42-44" / 106-112cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '32-34" / 81-86cm' : '36-38" / 91-96cm'}</td>
                  <td className="py-2.5 px-3">{isWomen ? '42-44" / 107-112cm' : '43-45" / 109-114cm'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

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
