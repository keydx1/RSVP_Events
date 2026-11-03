<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>E-Ticket {{ $ticket->ticket_code }}</title>
    <style>
        @page { margin: 40px; }
        body { font-family: DejaVu Sans, sans-serif; color: #191E1A; }
        .card { border: 2px solid #0E7B54; border-radius: 16px; padding: 28px; }
        .brand { color: #0E7B54; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; }
        h1 { font-size: 24px; margin: 6px 0 2px; }
        .muted { color: #5B6159; font-size: 12px; }
        .code { font-size: 22px; letter-spacing: 3px; color: #0A5C3F; font-weight: bold; }
        table { width: 100%; margin-top: 18px; border-collapse: collapse; }
        td { padding: 6px 0; font-size: 13px; vertical-align: top; }
        td.label { color: #5B6159; width: 40%; }
        .qr { text-align: center; margin-top: 18px; }
        .footer { margin-top: 22px; font-size: 11px; color: #6E736A; border-top: 1px solid #E4E3D9; padding-top: 10px; }
    </style>
</head>
<body>
    <div class="card">
        <div class="brand">E-Ticket</div>
        <h1>{{ $event->title }}</h1>
        <div class="muted">
            {{ optional($event->starts_at)->format('l, F j, Y g:i A') }}
            @if ($event->venue_name) &middot; {{ $event->venue_name }} @endif
        </div>

        <table>
            <tr><td class="label">Guest</td><td>{{ $guest->name }}</td></tr>
            <tr><td class="label">Ticket code</td><td class="code">{{ $ticket->ticket_code }}</td></tr>
            <tr><td class="label">Party size</td><td>{{ $guest->rsvp?->guest_count ?? 1 }}</td></tr>
            @if ($event->venue_address)
                <tr><td class="label">Venue</td><td>{{ $event->venue_address }}</td></tr>
            @endif
            <tr><td class="label">Issued</td><td>{{ optional($ticket->issued_at)->format('M j, Y g:i A') }}</td></tr>
        </table>

        <div class="qr">{!! $qrSvg !!}</div>

        <div class="footer">
            Present this ticket (printed or on your phone) at the entrance. The QR code is scanned once;
            duplicate scans are rejected.
        </div>
    </div>
</body>
</html>
