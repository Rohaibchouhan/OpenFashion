import { formatCurrency } from '@/lib/utils/format';

export interface PriceDisplayProps {
  price: number;
  originalPrice?: number;
  discount?: number | null;
  className?: string;
  priceClassName?: string;
  originalClassName?: string;
}

export default function PriceDisplay({
  price,
  originalPrice,
  discount,
  className = '',
  priceClassName = '',
  originalClassName = '',
}: PriceDisplayProps) {
  const hasDiscount = originalPrice && originalPrice > price;

  return (
    <div className={`flex items-baseline gap-2 ${className}`}>
      <span className={`font-medium tracking-tight text-on-surface ${priceClassName}`}>
        {formatCurrency(price)}
      </span>
      {hasDiscount && (
        <span className={`text-sm text-secondary line-through font-normal ${originalClassName}`}>
          {formatCurrency(originalPrice)}
        </span>
      )}
      {hasDiscount && discount && discount > 0 ? (
        <span className="text-xs font-medium text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">
          -{discount}%
        </span>
      ) : null}
    </div>
  );
}
