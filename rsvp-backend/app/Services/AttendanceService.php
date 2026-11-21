<?php

namespace App\Services;

use App\Models\AttendanceResponse;
use App\Models\Event;
use App\Models\Guest;
use Illuminate\Support\Collection;

class AttendanceService
{
    /**
     * Record (or refresh) one attendee's attendance for an event.
     *
     * A repeated submission from the same person is not an error: the existing
     * row is updated with their latest answer, which also keeps a double click
     * from inflating the organizer's counts.
     */
    public function record(Event $event, array $data, ?Guest $guest = null): AttendanceResponse
    {
        $name = trim((string) $data['name']);
        $status = (string) $data['status'];
        // Optional: leaving the field blank is valid and means no companions.
        $companionCount = $status === 'attending'
            ? max(0, min(20, (int) ($data['companion_count'] ?? 0)))
            : 0;

        $values = [
            'guest_id' => $guest?->id,
            'template_id' => $event->template_id,
            'attendee_name' => $name,
            'status' => $status,
            'companion_count' => $companionCount,
            // Only a "cannot attend" answer carries a reason.
            'reason' => $status === 'not_attending'
                ? (trim((string) ($data['reason'] ?? '')) ?: null)
                : null,
            'submitted_at' => now(),
        ];

        // Two taps from the same person must not race the unique event+name
        // index: the second one updates the row the first one created.
        $response = AttendanceResponse::query()->createOrFirst(
            [
                'event_id' => $event->id,
                'name_key' => $this->nameKey($name),
            ],
            $values,
        );

        if (! $response->wasRecentlyCreated) {
            $response->forceFill($values)->save();
        }

        return $response->load('guest');
    }

    /**
     * Everything the organizer's attendance screen needs, in one payload.
     *
     * @return array{summary: array<string, mixed>, attending: Collection, not_attending: Collection}
     */
    public function overview(Event $event): array
    {
        $responses = AttendanceResponse::with('guest')
            ->where('event_id', $event->id)
            ->orderByDesc('submitted_at')
            ->orderBy('attendee_name')
            ->get();

        $attending = $responses->where('status', 'attending')->values();
        $notAttending = $responses->where('status', 'not_attending')->values();

        return [
            'summary' => [
                'total' => $responses->count(),
                'attending' => $attending->count(),
                'not_attending' => $notAttending->count(),
                'last_submitted_at' => $responses->first()?->submitted_at?->toIso8601String(),
            ],
            'attending' => $attending,
            'not_attending' => $notAttending,
        ];
    }

    /** Case- and spacing-insensitive name, used to spot a repeat submission. */
    private function nameKey(string $name): string
    {
        return mb_strtolower((string) preg_replace('/\s+/u', ' ', trim($name)));
    }
}
