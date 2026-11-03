<?php

namespace Database\Seeders;

use App\Enums\EventStatus;
use App\Enums\RoleName;
use App\Enums\RsvpStatus;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\EventCategory;
use App\Models\Feedback;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\Role;
use App\Models\Template;
use App\Models\Theme;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Throw-away demo content used only to capture UI/UX screenshots in light mode.
 * Runs against a separate sqlite file (database/showcase.sqlite), never the
 * real MySQL database.
 */
class ShowcaseSeeder extends Seeder
{
    public function run(): void
    {
        $organizer = User::where('email', 'banthings2@gmail.com')->firstOrFail();
        $admin = User::where('email', 'carlalcantara22sh@gmail.com')->firstOrFail();

        $guestRole = Role::where('name', RoleName::GUEST->value)->firstOrFail();
        $guestUser = User::updateOrCreate(
            ['email' => 'showcase.guest@gmail.com'],
            [
                'name' => 'Grace Guest',
                'password' => Hash::make('Showcase@12345'),
                'role_id' => $guestRole->id,
                'status' => 'active',
                'email_verified_at' => now(),
            ],
        );

        $category = EventCategory::query()->first();
        $theme = Theme::query()->first();
        $template = Template::query()->first();

        $main = Event::updateOrCreate(
            ['slug' => 'grand-wedding-fair-showcase'],
            [
                'organizer_id' => $organizer->id,
                'category_id' => $category?->id,
                'theme_id' => $theme?->id,
                'template_id' => $template?->id,
                'title' => 'Grand Wedding Fair 2026',
                'description' => 'A full-day celebration of love, music and good food. Doors open at 4:00 PM; dinner service starts at 6:30 PM. Dress code: formal (black tie optional).',
                'venue_name' => 'Grand Palais Ballroom',
                'venue_address' => '1200 Orchard Avenue, Bay City',
                'starts_at' => now()->addDays(14)->setTime(16, 0),
                'ends_at' => now()->addDays(14)->setTime(23, 0),
                'rsvp_deadline' => now()->addDays(7),
                'capacity' => 200,
                'visibility' => 'private',
                'status' => EventStatus::PUBLISHED->value,
                'settings' => [],
            ],
        );

        $draft = Event::updateOrCreate(
            ['slug' => 'tech-summit-kickoff-showcase'],
            [
                'organizer_id' => $organizer->id,
                'category_id' => $category?->id,
                'title' => 'Tech Summit Kickoff',
                'description' => 'Draft agenda and speaker line-up still being finalised.',
                'venue_name' => 'Innovation Hall',
                'venue_address' => '88 Startup Street',
                'starts_at' => now()->addDays(45)->setTime(9, 0),
                'ends_at' => now()->addDays(45)->setTime(17, 0),
                'rsvp_deadline' => now()->addDays(38),
                'capacity' => 120,
                'visibility' => 'private',
                'status' => EventStatus::DRAFT->value,
                'settings' => [],
            ],
        );

        $past = Event::updateOrCreate(
            ['slug' => 'company-christmas-party-showcase'],
            [
                'organizer_id' => $organizer->id,
                'category_id' => $category?->id,
                'theme_id' => $theme?->id,
                'title' => 'Company Christmas Party 2025',
                'description' => 'Year-end dinner, awards and a live band. Thank you for a great year!',
                'venue_name' => 'Skyline Rooftop Lounge',
                'venue_address' => '5 Riverside Drive',
                'starts_at' => now()->subDays(21)->setTime(18, 0),
                'ends_at' => now()->subDays(21)->setTime(23, 30),
                'rsvp_deadline' => now()->subDays(28),
                'capacity' => 80,
                'visibility' => 'public',
                'status' => EventStatus::PUBLISHED->value,
                'settings' => [],
            ],
        );

        $names = [
            ['Maria Santos', 'maria.santos', 'Family', 2],
            ['John Dela Cruz', 'john.delacruz', 'Friends', 1],
            ['Angelica Reyes', 'angelica.reyes', 'Work', 0],
            ['Paolo Mendoza', 'paolo.mendoza', 'Friends', 1],
            ['Bea Villanueva', 'bea.villanueva', 'Family', 3],
            ['Miguel Torres', 'miguel.torres', 'Work', 1],
            ['Sofia Ramos', 'sofia.ramos', 'Friends', 0],
            ['Carlo Aquino', 'carlo.aquino', 'Work', 1],
            ['Nina Bautista', 'nina.bautista', 'Family', 2],
            ['Rafael Lim', 'rafael.lim', 'Friends', 1],
            ['Trisha Gonzalez', 'trisha.gonzalez', 'Work', 0],
            ['Kevin Fernandez', 'kevin.fernandez', 'Family', 1],
            ['Lara Cruz', 'lara.cruz', 'Friends', 2],
            ['Dominc Sy', 'dominic.sy', 'Work', 1],
            ['Hannah Morales', 'hannah.morales', 'Family', 1],
            ['Ivan Roces', 'ivan.roces', 'Friends', 0],
        ];

        // The two guests tied to the signed-in guest account (portal list).
        $portalGuests = [];
        $statuses = [
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::DECLINED->value,
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::PENDING->value,
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::MAYBE->value,
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::DECLINED->value,
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::PENDING->value,
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::DECLINED->value,
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::PENDING->value,
            RsvpStatus::CONFIRMED->value,
            RsvpStatus::PENDING->value,
        ];

        foreach ($names as $i => [$name, $handle, $group, $plusOnes]) {
            $guest = Guest::updateOrCreate(
                ['event_id' => $main->id, 'email' => "{$handle}@gmail.com"],
                [
                    'user_id' => null,
                    'name' => $name,
                    'phone' => '+63 9'.Str::padLeft((string) ($i + 100000000), 9, '0'),
                    'group_name' => $group,
                    'plus_ones_allowed' => $plusOnes,
                    'invitation_token' => Str::random(48),
                    'invited_at' => now()->subDays(5),
                ],
            );

            $status = $statuses[$i];
            $rsvp = Rsvp::updateOrCreate(
                ['event_id' => $main->id, 'guest_id' => $guest->id],
                [
                    'status' => $status,
                    'guest_count' => $status === RsvpStatus::CONFIRMED->value ? 1 + ($plusOnes > 0 ? 1 : 0) : 1,
                    'dietary_restrictions' => $i % 3 === 0 ? 'Vegetarian, no shellfish' : ($i % 3 === 1 ? 'None' : ''),
                    'message' => $i % 4 === 0 ? 'Congratulations! See you there.' : null,
                    'responded_at' => $status === RsvpStatus::PENDING->value ? null : now()->subDays($i % 4),
                ],
            );

            if ($status === RsvpStatus::CONFIRMED->value) {
                Ticket::updateOrCreate(
                    ['event_id' => $main->id, 'rsvp_id' => $rsvp->id],
                    [
                        'ticket_code' => 'GW-'.strtoupper(Str::padLeft((string) ($i + 1), 4, '0')),
                        'qr_payload' => 'GW-'.strtoupper(Str::padLeft((string) ($i + 1), 4, '0')),
                        'issued_at' => now()->subDays(4),
                        'checked_in_at' => $i < 3 ? now()->subDays(1) : null,
                    ],
                );
            }
        }

        // Two of those guests belong to the signed-in guest account.
        $portalEmails = ['maria.santos@gmail.com', 'sofia.ramos@gmail.com'];
        foreach ($portalEmails as $email) {
            $guest = Guest::where('event_id', $main->id)->where('email', $email)->first();
            if ($guest) {
                $guest->update(['user_id' => $guestUser->id]);
                $portalGuests[] = $guest;
            }
        }

        // A past event with check-ins and feedback.
        $pastNames = [
            ['Andrea Lopez', 'andrea.lopez'],
            ['Ben Castillo', 'ben.castillo'],
            ['Cathy Yang', 'cathy.yang'],
            ['Diego Naval', 'diego.naval'],
            ['Ella Fernandez', 'ella.fernandez'],
            ['Frank Rivera', 'frank.rivera'],
            ['Gina Padilla', 'gina.padilla'],
            ['Henry Tan', 'henry.tan'],
        ];

        foreach ($pastNames as $i => [$name, $handle]) {
            $guest = Guest::updateOrCreate(
                ['event_id' => $past->id, 'email' => "{$handle}@gmail.com"],
                [
                    'name' => $name,
                    'phone' => '+63 9'.Str::padLeft((string) ($i + 200000000), 9, '0'),
                    'group_name' => $i % 2 === 0 ? 'Work' : 'Friends',
                    'plus_ones_allowed' => 1,
                    'invitation_token' => Str::random(48),
                    'invited_at' => now()->subDays(30),
                ],
            );

            $declined = $i === 6;
            $rsvp = Rsvp::updateOrCreate(
                ['event_id' => $past->id, 'guest_id' => $guest->id],
                [
                    'status' => $declined ? RsvpStatus::DECLINED->value : RsvpStatus::CONFIRMED->value,
                    'guest_count' => 2,
                    'dietary_restrictions' => $i % 2 === 0 ? 'No pork' : null,
                    'message' => null,
                    'responded_at' => now()->subDays(25),
                ],
            );

            if (! $declined) {
                $code = 'XMS-'.strtoupper(Str::padLeft((string) ($i + 1), 4, '0'));
                $ticket = Ticket::updateOrCreate(
                    ['event_id' => $past->id, 'rsvp_id' => $rsvp->id],
                    [
                        'ticket_code' => $code,
                        'qr_payload' => $code,
                        'issued_at' => now()->subDays(24),
                        'checked_in_at' => $i < 5 ? now()->subDays(21)->addMinutes($i * 7) : null,
                    ],
                );

                CheckIn::updateOrCreate(
                    ['event_id' => $past->id, 'ticket_id' => $ticket->id],
                    [
                        'guest_id' => $guest->id,
                        'scanned_by' => $organizer->id,
                        'device_info' => 'Front desk tablet',
                        'scanned_at' => $ticket->checked_in_at,
                        'result' => 'success',
                    ],
                );

                if ($i < 5) {
                    Feedback::updateOrCreate(
                        ['event_id' => $past->id, 'guest_id' => $guest->id],
                        [
                            'rating' => 5 - ($i % 3),
                            'comment' => [
                                'Everything ran on time and the food was excellent.',
                                'Great venue, but the queue at the entrance was a bit long.',
                                'Loved the live band! Would come again.',
                                'Very well organised, thank you the team.',
                                'Nice people, lovely night overall.',
                            ][$i],
                            'would_recommend' => $i !== 1,
                            'submitted_at' => now()->subDays(20),
                        ],
                    );
                }
            }
        }

        // Give the signed-in guest account one finished invitation too.
        $portalPast = Guest::where('event_id', $past->id)->where('email', 'cathy.yang@gmail.com')->first();
        if ($portalPast) {
            $portalPast->update(['user_id' => $guestUser->id, 'email' => 'showcase.guest@gmail.com']);
        }

        Announcement::updateOrCreate(
            ['title' => 'Scheduled maintenance this Sunday'],
            [
                'created_by' => $admin->id,
                'body' => 'The RSVP portal will be read-only from 2:00 AM to 4:00 AM while we apply a database upgrade. Invitations and tickets stay available the whole time.',
                'audience' => 'all',
                'channels' => ['in_app'],
                'published_at' => now()->subDays(2),
                'expires_at' => now()->addDays(5),
            ],
        );

        Announcement::updateOrCreate(
            ['title' => 'New e-ticket QR check-in'],
            [
                'created_by' => $admin->id,
                'body' => 'Organizers can now scan the QR code on every e-ticket at the door instead of checking names manually.',
                'audience' => 'organizer',
                'channels' => ['in_app'],
                'published_at' => now()->subDays(9),
                'expires_at' => null,
            ],
        );

        // A few audit rows so the log page has content before any sign-in.
        foreach ([
            ['auth.login', 'Signed in to the admin console'],
            ['users.update', 'Changed the role of a user'],
            ['events.publish', 'Published the event "Grand Wedding Fair 2026"'],
            ['announcements.create', 'Created the announcement "Scheduled maintenance this Sunday"'],
            ['roles.update', 'Updated permissions for the organizer role'],
        ] as $i => [$action, $description]) {
            $log = AuditLog::firstOrCreate(
                ['action' => $action],
                [
                    'user_id' => $i % 2 === 0 ? $admin->id : $organizer->id,
                    'entity_type' => 'event',
                    'ip_address' => '127.0.0.1',
                    'user_agent' => 'Mozilla/5.0 Showcase',
                    'new_values' => ['description' => $description],
                ],
            );

            if ($log->wasRecentlyCreated) {
                $log->timestamps = false;
                $log->created_at = now()->subDays(3 - min($i, 3))->subHours($i);
                $log->save();
            }
        }
    }
}
