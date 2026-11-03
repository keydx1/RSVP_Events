<?php

namespace Database\Seeders;

use App\Enums\TemplateScope;
use App\Models\Template;
use App\Models\Theme;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class TemplateSeeder extends Seeder
{
    public function run(): void
    {
        $theme = Theme::where('slug', 'garden-green')->first();

        $templates = [
            [
                'name' => 'Classic Invitation',
                'blocks' => [
                    ['type' => 'hero', 'title' => 'You are invited', 'subtitle' => '{{event.title}}'],
                    ['type' => 'details', 'title' => 'Event details'],
                    ['type' => 'rsvp', 'title' => 'Will you attend?'],
                    ['type' => 'footer', 'title' => 'We hope to see you there'],
                ],
            ],
            [
                'name' => 'Modern Minimal',
                'blocks' => [
                    ['type' => 'hero', 'title' => '{{event.title}}', 'subtitle' => '{{event.venue_name}}'],
                    ['type' => 'rsvp', 'title' => 'RSVP'],
                ],
            ],
        ];

        foreach ($templates as $template) {
            Template::updateOrCreate(
                ['slug' => Str::slug($template['name'])],
                [
                    'name' => $template['name'],
                    'slug' => Str::slug($template['name']),
                    'scope' => TemplateScope::GLOBAL->value,
                    'owner_id' => null,
                    'theme_id' => $theme?->id,
                    'blocks' => $template['blocks'],
                    'is_active' => true,
                ]
            );
        }
    }
}
