<?php

namespace App\Notifications;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class OrderLifecycleNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public string $eventKey,
        public string $orderNumber,
        public string $title,
        public string $message,
        public array $extra = []
    ) {}

    /**
     * In-app notifications always store in the database channel; email is enabled only when a real mail driver is configured.
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];
        $mailer = (string) config('mail.default', 'log');
        if (!in_array($mailer, ['log', 'array', ''], true) && !empty($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage())
            ->subject($this->title)
            ->greeting("Hello " . ($notifiable->name ?? 'Customer') . ",")
            ->line($this->message)
            ->line("Reference: {$this->orderNumber}");
    }

    public function toArray(object $notifiable): array
    {
        $mailer = (string) config('mail.default', 'log');

        return [
            'event' => $this->eventKey,
            'order_number' => $this->orderNumber,
            'title' => $this->title,
            'message' => $this->message,
            'channels_dispatched' => in_array($mailer, ['log', 'array', ''], true) ? ['database'] : ['database', 'mail'],
            'extra' => $this->extra,
        ];
    }

    public static function dispatchForOrder(
        Order $order,
        string $eventKey,
        string $title,
        string $message,
        array $extra = []
    ): void {
        $notification = new self($eventKey, $order->order_number, $title, $message, $extra);

        $recipient = $order->user;
        if ($recipient) {
            $recipient->notify($notification);
            return;
        }

        // Persist notification on Order when customer checked out as guest
        \App\Models\Notification::create([
            'type' => self::class,
            'notifiable_type' => Order::class,
            'notifiable_id' => $order->id,
            'data' => $notification->toArray($order),
        ]);
    }
}
