<?php

namespace App\Console\Commands;

use App\Models\Shipment;
use App\Services\Shipping\FulfillmentService;
use Illuminate\Console\Command;

class SyncShipmentTrackingCommand extends Command
{
    protected $signature = 'shipments:sync-tracking {--limit=50}';
    protected $description = 'Poll live courier APIs for active shipment tracking updates';

    public function handle(FulfillmentService $fulfillment): int
    {
        $limit = max(1, min(200, (int) $this->option('limit')));

        $shipments = Shipment::whereIn('status', [
            'Label Created',
            'Packed',
            'Dispatched',
            'In Transit',
            'Out for Delivery',
            'Delivery Attempt Failed',
        ])
            ->whereNotIn('provider', ['manual'])
            ->orderBy('updated_at')
            ->limit($limit)
            ->get();

        $synced = 0;
        foreach ($shipments as $shipment) {
            try {
                $res = $fulfillment->refreshTracking($shipment);
                if (($res['addedEvents'] ?? 0) > 0) {
                    $synced++;
                }
            } catch (\Throwable $e) {
                $this->warn("Failed to sync {$shipment->shipment_reference}: {$e->getMessage()}");
            }
        }

        $this->info("Processed {$shipments->count()} shipment(s); updated {$synced}.");

        return self::SUCCESS;
    }
}
