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
    /** How many personal links one response carries; thousands would break the UI. */
    private const LINKS_PER_RESPONSE = 200;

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

        $total = (clone $query)->count();

        // Return only the first page of links: a guest list in the thousands
        // would otherwise produce a multi-megabyte response the browser cannot
        // render. Every guest is still marked invited.
        $guests = (clone $query)
            ->orderBy('id')
            ->limit(self::LINKS_PER_RESPONSE)
            ->get();

        $now = now();

        // Chunked update: thousands of ids in one IN() clause is slow and can
        // exceed the database's placeholder limit.
        (clone $query)->select('id')->chunkById(500, function ($chunk) use ($now) {
            Guest::whereIn('id', $chunk->pluck('id'))->update(['invited_at' => $now]);
        });

        $this->audit->log('invitations.sent', $event, [], ['count' => $total]);

        return ApiResponse::data([
            'sent' => $total,
            'truncated' => $total > $guests->count(),
            'invitations' => $guests->map(fn (Guest $g) => [
                'guest_id' => $g->id,
                'name' => $g->name,
                'email' => $g->email,
                'token' => $g->invitation_token,
                'url' => FrontendUrl::invitation($g->invitation_token),
            ])->values()->all(),
        ], "{$total} invitation(s) queued.");
    }

    /**
     * POST /api/organizer/events/{event}/invitations/share — O9
     * Returns the shareable public event link (the organizer UI renders it as a QR).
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
