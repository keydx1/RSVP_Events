<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Enums\RsvpStatus;
use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Guest;
use App\Models\SeatingAssignment;
use App\Models\SeatingTable;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Seating arrangements (tables + assignments) for one event.
 *
 * Capacity is measured in seats, not rows: a confirmed guest with two people in
 * their party occupies three consecutive seats, and each person — the guest and
 * every named companion — is listed with their own seat number. The party size
 * always comes from the live RSVP record, so editing an RSVP or a companion is
 * reflected in the seating overview without re-saving every assignment.
 *
 * Every mutation returns the same full state payload the GET returns, so the
 * seating screen can update from a single response.
 */
class SeatingController extends Controller
{
    private const SHAPES = ['round', 'rectangular', 'individual'];

    public function __construct(private AuditService $audit) {}

    /** GET /api/organizer/events/{event}/seating */
    public function index(Event $event): JsonResponse
    {
        return ApiResponse::data($this->state($event));
    }

    /** POST /api/organizer/events/{event}/seating/tables */
    public function storeTable(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'number' => ['nullable', 'string', 'max:20'],
            'name' => ['required', 'string', 'min:1', 'max:60'],
            'capacity' => ['required', 'integer', 'min:1', 'max:200'],
            'notes' => ['nullable', 'string', 'max:160'],
            'shape' => ['sometimes', Rule::in(self::SHAPES)],
        ]);

        $table = SeatingTable::create([
            'event_id' => $event->id,
            'number' => $data['number'] ?? null,
            'name' => $data['name'],
            'capacity' => $data['capacity'],
            'shape' => $data['shape'] ?? 'round',
            'notes' => $data['notes'] ?? null,
            'sort_order' => (int) SeatingTable::where('event_id', $event->id)->max('sort_order') + 1,
        ]);

        $this->audit->log('seating.table_created', $table, [], [
            'event_id' => $event->id,
            'number' => $table->number,
            'name' => $table->name,
            'capacity' => $table->capacity,
        ]);

        return ApiResponse::created($this->state($event), 'Table added.');
    }

    /** PUT|PATCH /api/organizer/events/{event}/seating/tables/{seatingTable} */
    public function updateTable(Request $request, Event $event, SeatingTable $seatingTable): JsonResponse
    {
        abort_unless((int) $seatingTable->event_id === (int) $event->id, 404);

        $data = $request->validate([
            'number' => ['nullable', 'string', 'max:20'],
            'name' => ['sometimes', 'string', 'min:1', 'max:60'],
            'capacity' => ['sometimes', 'integer', 'min:1', 'max:200'],
            'notes' => ['nullable', 'string', 'max:160'],
            'shape' => ['sometimes', Rule::in(self::SHAPES)],
        ]);

        if (isset($data['capacity'])) {
            $occupied = $this->occupiedSeats($seatingTable);

            if ($data['capacity'] < $occupied) {
                return ApiResponse::error(
                    "This table already seats {$occupied} guests, so its capacity cannot be below {$occupied}.",
                    422,
                );
            }
        }

        $old = $seatingTable->only(['number', 'name', 'capacity', 'notes', 'shape']);
        $seatingTable->update($data);
        $this->audit->log('seating.table_updated', $seatingTable, $old, $seatingTable->only(['number', 'name', 'capacity', 'notes', 'shape']));

        return ApiResponse::data($this->state($event), 'Table updated.');
    }

    /** DELETE /api/organizer/events/{event}/seating/tables/{seatingTable} */
    public function destroyTable(Event $event, SeatingTable $seatingTable): JsonResponse
    {
        abort_unless((int) $seatingTable->event_id === (int) $event->id, 404);

        $this->audit->log('seating.table_deleted', $seatingTable, ['name' => $seatingTable->name], []);
        // Assignments cascade, which returns those guests to the unassigned pool.
        $seatingTable->delete();

        return ApiResponse::data($this->state($event), 'Table deleted.');
    }

    /**
     * POST /api/organizer/events/{event}/seating/assignments
     * Seat a guest, or move an already seated guest by sending their new table.
     */
    public function assign(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'guest_id' => ['required', 'integer', 'exists:guests,id'],
            'seating_table_id' => ['required', 'integer', 'exists:seating_tables,id'],
            'seat_number' => ['nullable', 'integer', 'min:1', 'max:200'],
        ]);

        $guest = Guest::with(['rsvp.companions', 'companions'])->where('event_id', $event->id)->find($data['guest_id']);
        abort_unless($guest, 404, 'That guest does not belong to this event.');

        $table = SeatingTable::where('event_id', $event->id)->find($data['seating_table_id']);
        abort_unless($table, 404, 'That table does not belong to this event.');

        $party = $this->partySize($guest);
        $takenSeats = $this->takenSeats($table, $guest->id);

        if (count($takenSeats) + $party > $table->capacity) {
            $left = max(0, $table->capacity - count($takenSeats));

            return ApiResponse::error(
                "\"{$table->name}\" only has {$left} free ".($left === 1 ? 'seat' : 'seats').
                " and {$guest->name} needs {$party}.",
                422,
            );
        }

        if (! empty($data['seat_number'])) {
            $start = (int) $data['seat_number'];

            if ($start + $party - 1 > $table->capacity) {
                return ApiResponse::error("Seats {$start}–".($start + $party - 1)." do not fit at \"{$table->name}\".", 422);
            }

            for ($seat = $start; $seat < $start + $party; $seat++) {
                if (isset($takenSeats[$seat])) {
                    return ApiResponse::error("Seat {$seat} at \"{$table->name}\" is already taken.", 422);
                }
            }
        } else {
            $start = $this->firstFreeBlock($takenSeats, $party, $table->capacity);
        }

        if ($start === null) {
            return ApiResponse::error("No block of {$party} consecutive seats is free at \"{$table->name}\".", 422);
        }

        $previous = SeatingAssignment::where('guest_id', $guest->id)->first();

        try {
            $assignment = SeatingAssignment::updateOrCreate(
                ['guest_id' => $guest->id],
                [
                    'event_id' => $event->id,
                    'seating_table_id' => $table->id,
                    'seat_number' => $start,
                ],
            );
        } catch (\Illuminate\Database\QueryException) {
            // Another request took this seat between the check and the write;
            // answer 422 so the UI can refresh instead of failing with a 500.
            return ApiResponse::error('That seat was just taken. Please refresh and try again.', 422);
        }

        $this->audit->log(
            $previous ? 'seating.guest_moved' : 'seating.guest_assigned',
            $assignment,
            $previous ? ['seating_table_id' => $previous->seating_table_id, 'seat_number' => $previous->seat_number] : [],
            ['seating_table_id' => $table->id, 'seat_number' => $start, 'guest_id' => $guest->id],
        );

        return ApiResponse::data(
            $this->state($event),
            $previous ? 'Guest moved to '.$table->name.'.' : 'Guest seated at '.$table->name.'.',
        );
    }

    /** DELETE /api/organizer/events/{event}/seating/assignments/{guest} */
    public function unassign(Event $event, Guest $guest): JsonResponse
    {
        abort_unless((int) $guest->event_id === (int) $event->id, 404);

        $assignment = SeatingAssignment::where('event_id', $event->id)->where('guest_id', $guest->id)->first();

        if (! $assignment) {
            return ApiResponse::data($this->state($event), 'That guest is not seated.');
        }

        $this->audit->log('seating.guest_unassigned', $assignment, [
            'seating_table_id' => $assignment->seating_table_id,
            'seat_number' => $assignment->seat_number,
        ], []);
        $assignment->delete();

        return ApiResponse::data($this->state($event), 'Guest removed from the table.');
    }

    /**
     * POST /api/organizer/events/{event}/seating/auto-assign — O7
     *
     * Seats every confirmed party that is not seated yet, largest parties
     * first, keeping each party in one consecutive block.
     */
    public function autoAssign(Event $event): JsonResponse
    {
        $assigned = 0;
        $skipped = 0;

        DB::transaction(function () use ($event, &$assigned, &$skipped) {
            // One auto-assign at a time per event: a double click must not seat
            // the same guest twice and abort on the unique guest index.
            Event::whereKey($event->id)->lockForUpdate()->first();

            $seated = SeatingAssignment::where('event_id', $event->id)->pluck('guest_id')->all();
            $tables = SeatingTable::where('event_id', $event->id)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get();

            $taken = [];

            foreach ($tables as $table) {
                $taken[$table->id] = $this->takenSeats($table);
            }

            $guests = Guest::with(['rsvp.companions', 'companions'])
                ->where('event_id', $event->id)
                ->whereHas('rsvp', fn ($query) => $query->where('status', RsvpStatus::CONFIRMED->value))
                ->whereNotIn('id', $seated)
                ->get();

            // Large parties first: they have the fewest places to fit.
            $guests = $guests->sortByDesc(fn (Guest $guest) => $this->partySize($guest))->values();

            foreach ($guests as $guest) {
                $party = $this->partySize($guest);
                $placed = false;

                foreach ($tables as $table) {
                    $start = $this->firstFreeBlock($taken[$table->id], $party, $table->capacity);

                    if ($start === null) {
                        continue;
                    }

                    SeatingAssignment::create([
                        'event_id' => $event->id,
                        'seating_table_id' => $table->id,
                        'guest_id' => $guest->id,
                        'seat_number' => $start,
                    ]);

                    for ($seat = $start; $seat < $start + $party; $seat++) {
                        $taken[$table->id][$seat] = true;
                    }

                    $assigned++;
                    $placed = true;
                    break;
                }

                if (! $placed) {
                    $skipped++;
                }
            }
        });

        $this->audit->log('seating.auto_assigned', $event, [], ['assigned' => $assigned, 'skipped' => $skipped]);

        $message = $assigned === 0
            ? 'No unseated confirmed guests could be placed. Add a bigger table or free some seats.'
            : "{$assigned} guest(s) seated automatically".($skipped > 0 ? "; {$skipped} could not fit." : '.');

        return ApiResponse::data($this->state($event), $message);
    }

    /** GET /api/organizer/events/{event}/seating/export — printable seating sheet. */
    public function export(Event $event): StreamedResponse
    {
        $state = $this->state($event);
        $filename = 'seating-'.$event->slug.'.csv';

        return response()->streamDownload(function () use ($state) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Table number', 'Table name', 'Seat', 'Guest No.', 'Guest Name', 'Companion', 'RSVP', 'Seat status']);

            foreach ($state['tables'] as $table) {
                foreach ($table['people'] as $person) {
                    fputcsv($out, [
                        $table['number'] ?? '',
                        $table['name'],
                        $person['seat_number'] ?? '—',
                        $person['guest_number'] ?? '—',
                        $person['kind'] === 'guest' ? $person['name'] : '',
                        $person['kind'] === 'companion' ? $person['name'] : '',
                        $person['rsvp_status'] ?? 'no response',
                        $person['status'],
                    ]);
                }
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    /* ── helpers ──────────────────────────────────────────────────────── */

    private function state(Event $event): array
    {
        $guests = Guest::with(['rsvp.companions', 'companions'])
            ->where('event_id', $event->id)
            ->orderBy('name')
            ->get()
            ->keyBy('id');
        $tables = SeatingTable::where('event_id', $event->id)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();
        $assignments = SeatingAssignment::where('event_id', $event->id)->get()->groupBy('seating_table_id');

        $tablePayload = [];
        $assignedGuestIds = [];
        $occupiedTotal = 0;
        $capacityTotal = 0;

        foreach ($tables as $table) {
            $capacityTotal += $table->capacity;
            $rows = [];
            $people = [];
            $seatMap = [];

            foreach (range(1, max(1, $table->capacity)) as $seat) {
                $seatMap[$seat] = 'available';
            }

            foreach ($assignments->get($table->id, collect()) as $assignment) {
                $guest = $guests->get($assignment->guest_id);

                if (! $guest) {
                    continue;
                }

                $party = $this->partySize($guest);
                $status = $this->partyStatus($guest);
                $companions = $this->companionNames($guest, $party);
                $assignedGuestIds[$guest->id] = true;

                for ($seat = $assignment->seat_number; $seat < $assignment->seat_number + $party; $seat++) {
                    if (isset($seatMap[$seat])) {
                        $seatMap[$seat] = $status;
                    }
                }

                $rowPeople = [[
                    'kind' => 'guest',
                    'guest_id' => $guest->id,
                    'companion_id' => null,
                    'guest_number' => $guest->guest_number,
                    'name' => $guest->name,
                    'seat_number' => $assignment->seat_number,
                    'status' => $status,
                    'rsvp_status' => $guest->rsvp?->status?->value,
                ]];

                foreach ($companions as $index => $companion) {
                    $rowPeople[] = [
                        'kind' => 'companion',
                        'guest_id' => $guest->id,
                        'companion_id' => $companion['id'],
                        'guest_number' => $guest->guest_number,
                        'name' => $companion['name'],
                        'seat_number' => $assignment->seat_number + $index + 1,
                        'status' => $status,
                        'rsvp_status' => $guest->rsvp?->status?->value,
                    ];
                }

                // Drop anyone whose derived seat falls outside the table.
                $rowPeople = array_values(array_filter(
                    $rowPeople,
                    fn (array $person) => $person['seat_number'] <= $table->capacity,
                ));

                $rows[] = [
                    'id' => $assignment->id,
                    'guest_id' => $guest->id,
                    'guest_number' => $guest->guest_number,
                    'guest_name' => $guest->name,
                    'seat_number' => $assignment->seat_number,
                    'seats' => $party,
                    'companions' => max(0, $party - 1),
                    'companion_names' => array_column($companions, 'name'),
                    'rsvp_status' => $guest->rsvp?->status?->value,
                    'status' => $status,
                    'people' => $rowPeople,
                ];

                $people = array_merge($people, $rowPeople);
            }

            // Keep the listing ordered by seat, not by assignment insertion.
            usort($rows, fn ($a, $b) => $a['seat_number'] <=> $b['seat_number']);
            usort($people, fn ($a, $b) => $a['seat_number'] <=> $b['seat_number']);

            $occupied = count(array_filter($seatMap, fn ($status) => $status !== 'available'));
            $reserved = count(array_filter($seatMap, fn ($status) => $status === 'reserved'));
            $occupiedTotal += $occupied;

            $tablePayload[] = [
                'id' => $table->id,
                'number' => $table->number,
                'name' => $table->name,
                'capacity' => $table->capacity,
                'shape' => $table->shape ?? 'round',
                'notes' => $table->notes,
                'sort_order' => $table->sort_order,
                'occupied_seats' => $occupied,
                'reserved_seats' => $reserved,
                'available_seats' => max(0, $table->capacity - $occupied),
                'is_full' => $occupied >= $table->capacity,
                'assignments' => $rows,
                'people' => $people,
                'seats' => array_map(
                    fn ($seat, $status) => ['seat_number' => $seat, 'status' => $status],
                    array_keys($seatMap),
                    array_values($seatMap),
                ),
            ];
        }

        $unassigned = [];

        foreach ($guests as $guest) {
            if (isset($assignedGuestIds[$guest->id])) {
                continue;
            }

            $party = $this->partySize($guest);

            $unassigned[] = [
                'id' => $guest->id,
                'guest_number' => $guest->guest_number,
                'name' => $guest->name,
                'email' => $guest->email,
                'group_name' => $guest->group_name,
                'rsvp_status' => $guest->rsvp?->status?->value,
                'party_size' => $party,
                'companions' => max(0, $party - 1),
                'companion_names' => array_column($this->companionNames($guest, $party), 'name'),
            ];
        }

        return [
            'tables' => $tablePayload,
            'unassigned_guests' => $unassigned,
            'overview' => [
                'total_tables' => count($tablePayload),
                'total_capacity' => $capacityTotal,
                'occupied_seats' => $occupiedTotal,
                'available_seats' => max(0, $capacityTotal - $occupiedTotal),
                'assigned_guests' => count($assignedGuestIds),
                'unassigned_guests' => count($unassigned),
                'fully_occupied_tables' => count(array_filter($tablePayload, fn ($table) => $table['is_full'])),
                'utilization' => $capacityTotal > 0
                    ? round(($occupiedTotal / $capacityTotal) * 100, 1)
                    : 0.0,
            ],
        ];
    }

    /**
     * Seats a guest's party occupies. Only a confirmed RSVP is a firm number of
     * bodies; everyone else is seated as a single seat until they respond.
     */
    private function partySize(Guest $guest): int
    {
        $rsvp = $guest->rsvp;

        if ($rsvp && $rsvp->status === RsvpStatus::CONFIRMED) {
            return max(1, (int) $rsvp->guest_count);
        }

        return 1;
    }

    /** occupied for a confirmed party, reserved for anyone not yet confirmed. */
    private function partyStatus(Guest $guest): string
    {
        return $guest->rsvp?->status === RsvpStatus::CONFIRMED ? 'occupied' : 'reserved';
    }

    /**
     * Named companions with their seat offset. Designs saved before companions
     * existed can have `guest_count` above one without names, so the remaining
     * seats are labelled as companions rather than left blank.
     *
     * @return array<int, array{id: int|null, name: string}>
     */
    private function companionNames(Guest $guest, int $party): array
    {
        $named = $guest->rsvp?->companions?->values() ?? collect();
        $names = [];

        for ($index = 1; $index < $party; $index++) {
            $companion = $named->get($index - 1);
            $names[] = [
                'id' => $companion?->id,
                'name' => $companion?->name ?? 'Companion '.$index,
            ];
        }

        return $names;
    }

    /** @return array<int, true> seat number ⇒ taken, excluding one guest. */
    private function takenSeats(SeatingTable $table, ?int $exceptGuestId = null): array
    {
        $assignments = SeatingAssignment::with('guest.rsvp')
            ->where('seating_table_id', $table->id)
            ->when($exceptGuestId, fn ($query) => $query->where('guest_id', '!=', $exceptGuestId))
            ->get();

        $taken = [];

        foreach ($assignments as $assignment) {
            $guest = $assignment->guest;
            $size = $guest ? $this->partySize($guest) : 1;

            for ($seat = $assignment->seat_number; $seat < $assignment->seat_number + $size; $seat++) {
                $taken[$seat] = true;
            }
        }

        return $taken;
    }

    private function occupiedSeats(SeatingTable $table): int
    {
        return count($this->takenSeats($table));
    }

    /** @return int|null first seat of a free consecutive block, or null. */
    private function firstFreeBlock(array $takenSeats, int $party, int $capacity): ?int
    {
        for ($start = 1; $start + $party - 1 <= $capacity; $start++) {
            $fits = true;

            for ($seat = $start; $seat < $start + $party; $seat++) {
                if (isset($takenSeats[$seat])) {
                    $fits = false;
                    break;
                }
            }

            if ($fits) {
                return $start;
            }
        }

        return null;
    }
}
