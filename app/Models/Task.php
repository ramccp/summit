<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Carbon\CarbonImmutable;
use Database\Factories\TaskFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * @property CarbonImmutable|null $due_on
 * @property CarbonImmutable|null $done_on
 */
#[Fillable(['title', 'notes', 'due_on', 'done_on'])]
class Task extends Model
{
    /** @use HasFactory<TaskFactory> */
    use BelongsToUser, HasFactory;

    protected function casts(): array
    {
        return ['due_on' => 'date:Y-m-d', 'done_on' => 'date:Y-m-d'];
    }

    /** @return array<string, mixed> */
    public function forPage(): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'notes' => $this->notes,
            'due_on' => $this->due_on?->toDateString(),
            'done_on' => $this->done_on?->toDateString(),
        ];
    }
}
