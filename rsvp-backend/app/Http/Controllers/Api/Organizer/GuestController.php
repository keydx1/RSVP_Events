<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreGuestRequest;
use App\Http\Requests\UpdateGuestRequest;
use App\Http\Resources\GuestResource;
use App\Models\Event;
use App\Models\Guest;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GuestController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/organizer/events/{event}/guests — O7 */
    public function index(Request $request, Event $event)
    {
        $guests = Guest::with('rsvp')
            ->where('event_id', $event->id)
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->string('search');
                $q->where(fn ($w) => $w->where('name', 'like', "%{$s}%")->orWhere('email', 'like', "%{$s}%"));
            })
            ->when($request->filled('group_name'), fn ($q) => $q->where('group_name', $request->string('group_name')))
            ->when($request->filled('rsvp_status'), fn ($q) => $q->whereHas('rsvp', fn ($r) => $r->where('status', $request->string('rsvp_status'))))
            ->orderBy('name')
            ->paginate(min((int) $request->integer('per_page', 25), 200));

        return ApiResponse::paginate($guests, GuestResource::class);
    }

    /** POST /api/organizer/events/{event}/guests — O7 */
    public function store(StoreGuestRequest $request, Event $event)
    {
        $guest = Guest::create([
            'event_id' => $event->id,
            ...$request->validated(),
            'plus_ones_allowed' => $request->validated('plus_ones_allowed') ?? 0,
        ]);

        $this->audit->log('guest.created', $guest, [], ['name' => $guest->name]);

        return ApiResponse::created(new GuestResource($guest), 'Guest added.');
    }

    /** PUT /api/organizer/events/{event}/guests/{guest} — O7 */
    public function update(UpdateGuestRequest $request, Event $event, Guest $guest)
    {
        abort_unless((int) $guest->event_id === (int) $event->id, 404);

        $old = $guest->only(['name', 'email', 'phone', 'group_name']);
        $guest->update($request->validated());
        $this->audit->log('guest.updated', $guest, $old, $request->validated());

        return ApiResponse::data(new GuestResource($guest->fresh('rsvp')), 'Guest updated.');
    }

    /** DELETE /api/organizer/events/{event}/guests/{guest} */
    public function destroy(Event $event, Guest $guest)
    {
        abort_unless((int) $guest->event_id === (int) $event->id, 404);

        $this->audit->log('guest.deleted', $guest, ['name' => $guest->name], []);
        $guest->delete();

        return ApiResponse::message('Guest removed.');
    }

    /** GET /api/organizer/events/{event}/guests/export — O7 */
    public function export(Event $event): StreamedResponse
    {
        $filename = 'guests-'.$event->slug.'.csv';

        return response()->streamDownload(function () use ($event) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Name', 'Email', 'Phone', 'Group', 'Plus ones', 'RSVP status', 'Invited at', 'Invitation link']);

            Guest::with('rsvp')->where('event_id', $event->id)->orderBy('name')->chunk(500, function ($guests) use ($out) {
                foreach ($guests as $guest) {
                    fputcsv($out, [
                        $guest->name,
                        $guest->email,
                        $guest->phone,
                        $guest->group_name,
                        $guest->plus_ones_allowed,
                        $guest->rsvp?->status?->value ?? 'no response',
                        $guest->invited_at?->toDateTimeString(),
                        url("/guest/{$guest->invitation_token}/invitation"),
                    ]);
                }
            });

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }
}
