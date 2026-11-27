<?php

namespace App\Enums;

enum ShipmentStatus: string
{
    case Pending = 'Pending';
    case Processing = 'Processing';
    case LabelCreated = 'Label Created';
    case Packed = 'Packed';
    case Dispatched = 'Dispatched';
    case InTransit = 'In Transit';
    case OutForDelivery = 'Out for Delivery';
    case Delivered = 'Delivered';
    case DeliveryAttemptFailed = 'Delivery Attempt Failed';
    case Exception = 'Exception';
    case ReturnedToSender = 'Returned to Sender';
    case Cancelled = 'Cancelled';

    public static function values(): array
    {
        return array_map(fn (self $s) => $s->value, self::cases());
    }

    public static function normalize(string $raw): ?string
    {
        $clean = trim($raw);
        foreach (self::cases() as $case) {
            if (strcasecmp($case->value, $clean) === 0) {
                return $case->value;
            }
        }

        return match (strtolower($clean)) {
            'pre-transit', 'pre_transit' => self::Pending->value,
            'label_created' => self::LabelCreated->value,
            'shipped' => self::Dispatched->value,
            'in_transit' => self::InTransit->value,
            'out_for_delivery' => self::OutForDelivery->value,
            'failed delivery', 'delivery_attempt_failed', 'failed_delivery' => self::DeliveryAttemptFailed->value,
            'returned', 'returned_to_sender' => self::ReturnedToSender->value,
            'canceled' => self::Cancelled->value,
            default => null,
        };
    }
}
