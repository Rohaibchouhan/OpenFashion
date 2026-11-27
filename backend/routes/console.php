<?php

use App\Services\CartService;
use App\Services\CheckoutService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('checkout:release-expired-reservations', function (CheckoutService $checkoutService) {
    $count = $checkoutService->releaseExpiredReservations();
    $this->info("Released {$count} expired checkout reservation(s).");
})->purpose('Release expired unpaid checkout stock reservations');

Artisan::command('carts:cleanup-expired', function (CartService $cartService) {
    $count = $cartService->cleanupExpiredGuestCarts();
    $this->info("Cleaned up {$count} expired guest cart(s).");
})->purpose('Delete expired guest shopping carts');

Schedule::command('checkout:release-expired-reservations')->everyMinute();
Schedule::command('carts:cleanup-expired')->daily();
