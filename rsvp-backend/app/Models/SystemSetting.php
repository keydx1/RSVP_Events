<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SystemSetting extends Model
{
    use HasFactory;

    protected $fillable = ['key', 'value', 'group', 'type', 'updated_by'];

    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    /** Read one setting with a fallback, e.g. SystemSetting::value('payment.gcash_number'). */
    public static function value(string $key, mixed $default = null): mixed
    {
        $setting = static::where('key', $key)->first();

        return $setting ? $setting->typedValue() : $default;
    }

    /** Cast the stored string to the declared setting type. */
    public function typedValue(): mixed
    {
        return match ($this->type) {
            'number' => is_numeric($this->value) ? $this->value + 0 : null,
            'boolean' => filter_var($this->value, FILTER_VALIDATE_BOOLEAN),
            'json' => $this->value ? json_decode($this->value, true) : null,
            default => $this->value,
        };
    }
}
