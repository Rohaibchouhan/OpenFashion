<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NewsletterSubscription extends Model
{
    use HasFactory;

    protected $fillable = [
        'email',
        'status',
        'confirmation_token_hash',
        'confirmation_expires_at',
        'confirmed_at',
        'unsubscribe_token_hash',
        'unsubscribed_at',
    ];

    protected $hidden = [
        'confirmation_token_hash',
        'unsubscribe_token_hash',
    ];

    protected function casts(): array
    {
        return [
            'confirmation_expires_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'unsubscribed_at' => 'datetime',
        ];
    }
}
