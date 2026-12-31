<?php

namespace App\Http\Middleware;

use App\Models\Account;
use App\Models\Category;
use App\Models\Entry;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            'money' => fn () => $request->user() ? $this->quickMoney($request->user()) : null,
        ];
    }

    /**
     * What the + button needs on every page: the most used choices come first,
     * so an expense is an amount and one tap. Removed accounts and categories are
     * included, marked, because old entries still show their names.
     *
     * @return array<string, mixed>
     */
    private function quickMoney(User $user): array
    {
        $since = $user->today()->subDays(90)->toDateString();
        $uses = Entry::where('happened_on', '>=', $since)->whereNotNull('category_id')
            ->groupBy('category_id')->selectRaw('category_id, count(*) as uses')->toBase()->pluck('uses', 'category_id');

        return [
            'today' => $user->today()->toDateString(),
            'accounts' => Account::orderBy('id')->get(['id', 'name', 'kind', 'archived']),
            'categories' => Category::orderBy('id')->get(['id', 'name', 'kind', 'icon', 'archived'])
                ->sortByDesc(fn (Category $category) => (int) ($uses[$category->id] ?? 0))->values(),
            'group' => $user->group?->only(['id', 'name']),
            'lastAccount' => Entry::where('kind', '!=', 'transfer')->orderByDesc('id')->value('account_id'),
        ];
    }
}
