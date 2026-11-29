<?php

namespace Database\Seeders;

use App\Models\SystemSetting;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            ['key' => 'app.name', 'value' => 'RSVP Event', 'group' => 'general', 'type' => 'string'],
            ['key' => 'app.tagline', 'value' => 'Event invitation, RSVP & attendance', 'group' => 'general', 'type' => 'string'],
            ['key' => 'email.gmail_only', 'value' => '1', 'group' => 'security', 'type' => 'boolean'],
            ['key' => 'password.min_length', 'value' => '10', 'group' => 'security', 'type' => 'number'],
            ['key' => 'login.max_attempts', 'value' => '5', 'group' => 'security', 'type' => 'number'],
            ['key' => 'rsvp.allow_waitlist', 'value' => '0', 'group' => 'rsvp', 'type' => 'boolean'],
            ['key' => 'rsvp.default_deadline_days', 'value' => '7', 'group' => 'rsvp', 'type' => 'number'],
            ['key' => 'invitation.link_expiry_days', 'value' => '30', 'group' => 'rsvp', 'type' => 'number'],
            ['key' => 'ticket.qr_enabled', 'value' => '1', 'group' => 'ticket', 'type' => 'boolean'],
            ['key' => 'announcement.banner_enabled', 'value' => '1', 'group' => 'announcement', 'type' => 'boolean'],
            ['key' => 'payment.gcash_number', 'value' => '09270377666', 'group' => 'payment', 'type' => 'string'],
            ['key' => 'payment.gcash_name', 'value' => 'RSVP Event', 'group' => 'payment', 'type' => 'string'],
            ['key' => 'payment.organizer_fee', 'value' => '20000', 'group' => 'payment', 'type' => 'number'], // centavos = ₱200.00
            ['key' => 'payment.mode', 'value' => 'manual', 'group' => 'payment', 'type' => 'string'],       // manual | gateway
            ['key' => 'payment.gateway', 'value' => 'paymongo', 'group' => 'payment', 'type' => 'string'],
        ];

        foreach ($settings as $setting) {
            SystemSetting::updateOrCreate(['key' => $setting['key']], $setting);
        }
    }
}
