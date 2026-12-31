<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * A diet or workout plan that runs between two dates.
 *
 * @property CarbonImmutable $starts_on
 * @property CarbonImmutable $ends_on
 */
#[Fillable(['kind', 'title', 'starts_on', 'ends_on', 'file'])]
class HealthPlan extends Model
{
    use BelongsToUser;

    protected function casts(): array
    {
        return ['starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d'];
    }

    protected static function booted(): void
    {
        static::deleted(fn (HealthPlan $plan) => $plan->file && Storage::disk('local')->delete($plan->file));
    }

    /** @return HasMany<PlanItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(PlanItem::class)->orderBy('id');
    }

    /** The plan in force on a day. When two overlap, the one that started later wins. */
    public static function inForce(string $kind, CarbonImmutable $day): ?self
    {
        return self::where('kind', $kind)->where('starts_on', '<=', $day->toDateString())->where('ends_on', '>=', $day->toDateString())
            ->orderByDesc('starts_on')->orderByDesc('id')->first();
    }

    /** @return Collection<int, PlanItem> */
    public function itemsFor(CarbonImmutable $day): Collection
    {
        return $this->items()->where(fn ($query) => $query->whereNull('weekday')->orWhere('weekday', $day->dayOfWeekIso))->get();
    }

    /** @return array<string, mixed> */
    public function forPage(CarbonImmutable $day): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'starts_on' => $this->starts_on->toDateString(),
            'ends_on' => $this->ends_on->toDateString(),
            'dayNumber' => (int) $this->starts_on->diffInDays($day) + 1,
            'days' => (int) $this->starts_on->diffInDays($this->ends_on) + 1,
            'hasFile' => $this->file !== null,
            'items' => $this->itemsFor($day)->map->forPage()->values(),
        ];
    }
}
