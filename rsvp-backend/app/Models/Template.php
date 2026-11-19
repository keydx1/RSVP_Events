<?php

namespace App\Models;

use App\Enums\TemplateScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Template extends Model
{
    use HasFactory;

    protected $fillable = [
        'name', 'slug', 'scope', 'owner_id', 'theme_id', 'blocks', 'design',
        'orientation', 'photo_path', 'thumbnail_path', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'blocks' => 'array',
            'design' => 'array',
            'is_active' => 'boolean',
            'scope' => TemplateScope::class,
        ];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function theme(): BelongsTo
    {
        return $this->belongsTo(Theme::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }
}
