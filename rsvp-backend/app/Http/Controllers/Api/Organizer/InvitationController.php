<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Guest;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\FrontendUrl;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class InvitationController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /**
     * POST /api/organizer/events/{event}/invitations/send — O9
     * Marks the selected guests (or all) as invited and returns the links to share.
     */
    public function send(Request $request, Event $event)
    {
        $data = $request->validate([
            'guest_ids' => ['nullable', 'array'],
            'guest_ids.*' => ['integer', Rule::exists('guests', 'id')->where('event_id', $event->id)],
            'all' => ['sometimes', 'boolean'],
        ]);

        $query = Guest::where('event_id', $event->id);

        if (! ($data['all'] ?? false) && ! empty($data['guest_ids'])) {
            $query->whereIn('id', $data['guest_ids']);
        }

        $guests = $query->get();
        $now = now();
        Guest::whereIn('id', $guests->pluck('id'))->update(['invited_at' => $now]);

        $this->audit->log('invitations.sent', $event, [], ['count' => $guests->count()]);

        return ApiResponse::data([
            'sent' => $guests->count(),
            'invitations' => $guests->map(fn (Guest $g) => [
                'guest_id' => $g->id,
                'name' => $g->name,
                'email' => $g->email,
                'token' => $g->invitation_token,
                'url' => FrontendUrl::invitation($g->invitation_token),
            ])->values()->all(),
        ], "{$guests->count()} invitation(s) queued.");
    }

    /**
     * POST /api/organizer/events/{event}/invitations/share — O9
     * Returns a shareable public event link plus a QR payload for the whole event.
     */
    public function share(Request $request, Event $event)
    {
        $publicUrl = FrontendUrl::publicEvent($event->slug);

        return ApiResponse::data([
            'event_id' => $event->id,
            'title' => $event->title,
            'slug' => $event->slug,
            'public_url' => $publicUrl,
            'rsvp_deadline' => $event->rsvp_deadline?->toIso8601String(),
            'guests_total' => Guest::where('event_id', $event->id)->count(),
            'guests_invited' => Guest::where('event_id', $event->id)->whereNotNull('invited_at')->count(),
        ], 'Share link ready.');
    }
}
