<?php

namespace App\Services;

use App\Models\Event;
use App\Models\Guest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use League\Csv\Reader;

class GuestImportService
{
    private const HEADER_ALIASES = [
        'name' => ['name', 'full_name', 'fullname', 'guest', 'guest_name'],
        'email' => ['email', 'e-mail', 'email_address'],
        'phone' => ['phone', 'mobile', 'contact', 'phone_number'],
        'group_name' => ['group', 'group_name', 'table', 'category'],
        'plus_ones_allowed' => ['plus_ones', 'plus_ones_allowed', 'companions', 'allow_plus_ones'],
    ];

    /**
     * Parse a CSV upload into normalized rows plus a header map (§O8 upload → map).
     *
     * @return array{headers: array<int,string>, rows: array<int,array<string,mixed>>}
     */
    public function parse(UploadedFile $file): array
    {
        $csv = Reader::createFromPath($file->getRealPath(), 'r');
        $csv->setHeaderOffset(0);

        $headers = array_values(array_map('trim', $csv->getHeader()));
        $map = $this->mapHeaders($headers);

        $rows = [];
        foreach ($csv->getRecords() as $record) {
            $row = [
                'name' => $this->value($record, $map, 'name'),
                'email' => $this->value($record, $map, 'email'),
                'phone' => $this->value($record, $map, 'phone'),
                'group_name' => $this->value($record, $map, 'group_name'),
                'plus_ones_allowed' => (int) ($this->value($record, $map, 'plus_ones_allowed') ?: 0),
            ];

            if (trim((string) $row['name']) === '') {
                continue;
            }

            $rows[] = $row;
        }

        return ['headers' => $headers, 'rows' => $rows];
    }

    /**
     * Persist parsed rows for an event, skipping duplicate emails within the event.
     *
     * @return array{imported:int, skipped:int, batch_id:string, guests:array<int,Guest>}
     */
    public function persist(Event $event, array $rows): array
    {
        $batchId = (string) Str::uuid();
        $imported = 0;
        $skipped = 0;
        $guests = [];

        $existingEmails = Guest::where('event_id', $event->id)
            ->whereNotNull('email')
            ->pluck('email')
            ->map(fn ($e) => strtolower($e))
            ->all();

        foreach ($rows as $row) {
            $email = $row['email'] ? strtolower(trim($row['email'])) : null;

            if ($email && in_array($email, $existingEmails, true)) {
                $skipped++;

                continue;
            }

            $guest = Guest::create([
                'event_id' => $event->id,
                'name' => trim($row['name']),
                'email' => $email,
                'phone' => $row['phone'] ?: null,
                'group_name' => $row['group_name'] ?: null,
                'plus_ones_allowed' => (int) ($row['plus_ones_allowed'] ?? 0),
                'import_batch_id' => $batchId,
            ]);

            if ($email) {
                $existingEmails[] = $email;
            }

            $imported++;
            $guests[] = $guest;
        }

        return ['imported' => $imported, 'skipped' => $skipped, 'batch_id' => $batchId, 'guests' => $guests];
    }

    private function mapHeaders(array $headers): array
    {
        $normalized = array_map(fn ($h) => Str::slug($h, '_'), $headers);
        $map = [];

        foreach (self::HEADER_ALIASES as $field => $aliases) {
            foreach ($normalized as $index => $header) {
                if (in_array($header, $aliases, true)) {
                    $map[$field] = $headers[$index];
                    break;
                }
            }
        }

        return $map;
    }

    private function value(array $record, array $map, string $field): ?string
    {
        $header = $map[$field] ?? null;

        return $header !== null && isset($record[$header]) ? trim((string) $record[$header]) : null;
    }
}
