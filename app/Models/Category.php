<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Database\Factories\CategoryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['name', 'icon', 'kind', 'archived'])]
class Category extends Model
{
    /** @use HasFactory<CategoryFactory> */
    use BelongsToUser, HasFactory;

    /** The pictures a category can have. Keep the same as category-icon.tsx. */
    public const ICONS = [
        'basket', 'food', 'bus', 'fuel', 'bill', 'home', 'health', 'shopping', 'family', 'education',
        'fun', 'work', 'store', 'savings', 'gift', 'plane', 'phone', 'pet', 'fitness', 'loan', 'other',
    ];

    protected $attributes = ['archived' => false, 'icon' => 'other'];

    protected function casts(): array
    {
        return ['archived' => 'boolean'];
    }
}
