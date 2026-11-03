<?php

namespace App\Models;

use App\Enums\TemplateScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Theme extends Model
{
    use HasFactory;

    protected $fillable = [
        'name', 'slug', 'scope', 'owner_id', 'colors', 'fonts', 'preview_path', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'colors' => 'array',
            'fonts' => 'array',
            'is_active' => 'boolean',
            'scope' => TemplateScope::class,
        ];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function templates(): HasMany
    {
        return $this->hasMany(Template::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }
}
