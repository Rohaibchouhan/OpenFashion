'use client';

import { Heart } from 'lucide-react';
import { useWishlist } from '@/hooks/use-wishlist';
import { useToastStore } from '@/store/toast-store';
import { Product } from '@/types';

export interface WishlistButtonProps {
  product: Product;
  className?: string;
  iconClassName?: string;
}

export default function WishlistButton({
  product,
  className = '',
  iconClassName = 'w-5 h-5',
}: WishlistButtonProps) {
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { addToast } = useToastStore();
  const inWishlist = isInWishlist(product.id);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleWishlist(product);
    if (added) {
      addToast(`Added "${product.name}" to your wishlist`, 'success');
    } else {
      addToast(`Removed "${product.name}" from your wishlist`, 'info');
    }
  };

  return (
    <button
      onClick={handleClick}
      aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
      className={`p-2 rounded-full transition-all duration-200 focus:outline-none ${
        inWishlist
          ? 'bg-primary text-white shadow-md'
          : 'bg-white/90 text-on-surface hover:bg-white hover:text-black shadow-sm'
      } ${className}`}
    >
      <Heart
        className={`${iconClassName} transition-colors ${
          inWishlist ? 'fill-current text-white' : ''
        }`}
      />
    </button>
  );
}
