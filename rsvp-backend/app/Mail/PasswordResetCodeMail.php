<?php

namespace App\Mail;

use App\Services\PasswordResetCodeService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class PasswordResetCodeMail extends Mailable
{
    use Queueable;

    public function __construct(
        public string $code,
        public string $recipientName = '',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: config('app.name').' password reset code',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.password-reset-code',
            with: [
                'code' => $this->code,
                'name' => $this->recipientName,
                'minutes' => PasswordResetCodeService::EXPIRES_MINUTES,
            ],
        );
    }
}
