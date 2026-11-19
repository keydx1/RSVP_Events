<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreGuestRequest;
use App\Http\Requests\UpdateGuestRequest;
use App\Enums\RsvpStatus;
use App\Http\Resources\GuestResource;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\RsvpCompanion;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\FrontendUrl;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GuestController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/organizer/events/{event}/guests — O7 */
    public function index(Request $request, Event $event)
    {
        $guests = Guest::with(['rsvp.companions', 'companions', 'event'])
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

        return ApiResponse::created(new GuestResource($guest->load(['companions', 'event'])), 'Guest added.');
    }

    /** PUT /api/organizer/events/{event}/guests/{guest} — O7 */
    public function update(UpdateGuestRequest $request, Event $event, Guest $guest)
    {
        abort_unless((int) $guest->event_id === (int) $event->id, 404);

        $old = $guest->only(['name', 'email', 'phone', 'group_name']);
        $guest->update($request->validated());
        $this->audit->log('guest.updated', $guest, $old, $request->validated());

        return ApiResponse::data(new GuestResource($guest->fresh(['rsvp', 'companions', 'event'])), 'Guest updated.');
    }

    /** POST /api/organizer/events/{event}/guests/{guest}/companions — O7 */
    public function storeCompanion(Request $request, Event $event, Guest $guest)
    {
        abort_unless((int) $guest->event_id === (int) $event->id, 404);

        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:180'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'dietary_restrictions' => ['nullable', 'string', 'max:500'],
        ]);

        if (! $event->plus_ones_enabled) {
            return ApiResponse::error('Plus-ones are disabled for this event.', 422, [
                'name' => ['Enable plus-ones in Theme & template first.'],
            ]);
        }

        $limit = $event->companionLimitFor($guest);

        if ($guest->companions()->count() >= $limit) {
            return ApiResponse::error(
                "This invitation allows at most {$limit} " . ($limit === 1 ? 'companion' : 'companions') . '.',
                422,
                ['name' => ['Remove a companion before adding another.']],
            );
        }

        $companion = $guest->companions()->create([
            'event_id' => $event->id,
            ...$data,
        ]);

        $this->syncPartyCount($guest);
        $this->audit->log('guest.companion_added', $companion, [], ['guest_id' => $guest->id, 'name' => $companion->name]);

        return ApiResponse::created(
            new GuestResource($guest->fresh(['rsvp', 'companions', 'event'])),
            'Companion added.',
        );
    }

    /** PUT|PATCH /api/organizer/events/{event}/companions/{companion} — O7 */
    public function updateCompanion(Request $request, Event $event, RsvpCompanion $companion)
    {
        abort_unless((int) $companion->event_id === (int) $event->id, 404);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:180'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'dietary_restrictions' => ['nullable', 'string', 'max:500'],
        ]);

        $old = $companion->only(['name', 'email', 'phone', 'dietary_restrictions']);
        $companion->update($data);
        $this->audit->log('guest.companion_updated', $companion, $old, $data);

        $guest = $companion->guest;

        return ApiResponse::data(
            new GuestResource($guest->fresh(['rsvp', 'companions', 'event'])),
            'Companion updated.',
        );
    }

    /** DELETE /api/organizer/events/{event}/companions/{companion} — O7 */
    public function destroyCompanion(Event $event, RsvpCompanion $companion)
    {
        abort_unless((int) $companion->event_id === (int) $event->id, 404);

        $guest = $companion->guest;
        $this->audit->log('guest.companion_removed', $companion, ['name' => $companion->name], []);
        $companion->delete();

        if ($guest) {
            $this->syncPartyCount($guest);
        }

        return ApiResponse::message('Companion removed.');
    }

    /** Keeps the RSVP seat count in step with the companion list. */
    private function syncPartyCount(Guest $guest): void
    {
        $rsvp = Rsvp::where('event_id', $guest->event_id)->where('guest_id', $guest->id)->first();

        if ($rsvp && $rsvp->status === RsvpStatus::CONFIRMED) {
            $rsvp->update(['guest_count' => 1 + $guest->companions()->count()]);
        }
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
            fputcsv($out, ['Name', 'Email', 'Phone', 'Group', 'Plus ones', 'Companions', 'RSVP status', 'Invited at', 'Invitation link']);

            Guest::with(['rsvp', 'companions'])->where('event_id', $event->id)->orderBy('name')->chunk(500, function ($guests) use ($out) {
                foreach ($guests as $guest) {
                    fputcsv($out, [
                        $guest->name,
                        $guest->email,
                        $guest->phone,
                        $guest->group_name,
                        $guest->plus_ones_allowed,
                        $guest->companions->pluck('name')->implode('; '),
                        $guest->rsvp?->status?->value ?? 'no response',
                        $guest->invited_at?->toDateTimeString(),
                        FrontendUrl::invitation($guest->invitation_token),
                    ]);
                }
            });

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }
}
