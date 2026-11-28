<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'payments' => [
        'default' => env('PAYMENT_PROVIDER', 'stripe'),
        'frontend_callback_url' => env('PAYMENT_FRONTEND_CALLBACK_URL', env('FRONTEND_URL', 'http://localhost:3000') . '/checkout/payment-callback'),
    ],

    'stripe' => [
        'key' => env('STRIPE_KEY'),
        'secret' => env('STRIPE_SECRET'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
        'webhook_tolerance' => (int) env('STRIPE_WEBHOOK_TOLERANCE', 300),
    ],

    'sandbox' => [
        'webhook_secret' => env('SANDBOX_PAYMENT_WEBHOOK_SECRET', 'velora-local-sandbox-webhook-secret'),
    ],

    'shipping' => [
        'default' => env('SHIPPING_PROVIDER', 'manual'),
        'dispatch_origin' => env('SHIPPING_DISPATCH_ORIGIN', 'New York Fulfillment Hub'),
        'sandbox' => [
            'webhook_secret' => env('SANDBOX_SHIPPING_WEBHOOK_SECRET', 'velora-local-sandbox-shipping-secret'),
        ],
        'dhl' => [
            'api_key' => env('DHL_API_KEY'),
            'api_secret' => env('DHL_API_SECRET'),
            'account_number' => env('DHL_ACCOUNT_NUMBER'),
            'base_url' => env('DHL_BASE_URL', 'https://express.api.dhl.com/mydhlapi/test'),
            'webhook_secret' => env('DHL_WEBHOOK_SECRET'),
            'origin_country' => env('SHIPPING_ORIGIN_COUNTRY', 'US'),
            'origin_city' => env('SHIPPING_ORIGIN_CITY', 'New York'),
            'origin_postal_code' => env('SHIPPING_ORIGIN_POSTAL_CODE', '10001'),
        ],
        'fedex' => [
            'client_id' => env('FEDEX_CLIENT_ID'),
            'client_secret' => env('FEDEX_CLIENT_SECRET'),
            'account_number' => env('FEDEX_ACCOUNT_NUMBER'),
            'webhook_secret' => env('FEDEX_WEBHOOK_SECRET'),
        ],
        'ups' => [
            'client_id' => env('UPS_CLIENT_ID'),
            'client_secret' => env('UPS_CLIENT_SECRET'),
            'account_number' => env('UPS_ACCOUNT_NUMBER'),
            'webhook_secret' => env('UPS_WEBHOOK_SECRET'),
        ],
    ],

];
