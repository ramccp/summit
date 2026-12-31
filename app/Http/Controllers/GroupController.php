<?php

namespace App\Http\Controllers;

use App\Models\Entry;
use App\Models\Group;
use App\Models\Invite;
use App\Models\User;
use App\Rules\Rupees;
use App\Support\GroupMonth;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GroupController extends Controller
{
    public function show(Request $request, ?string $month = null): Response
    {
        $user = $request->user();
        $first = $month === null ? $user->today()->startOfMonth() : $this->month($month);
        $group = $user->group;

        if (! $group) {
            return Inertia::render('group-start');
        }

        $money = new GroupMonth($group, $user, $first);
        $entries = $money->entries();

        return Inertia::render('group', [
            'month' => $first->format('Y-m'),
            'today' => $user->today()->toDateString(),
            'group' => ['name' => $group->name, 'owner_id' => $group->owner_id, 'most' => Group::MOST],
            'totals' => $money->totals(),
            'people' => $money->people(),
            'entries' => $entries,
            // The viewer's own ones in full, so they can be changed from here.
            'own' => (object) Entry::whereIn('id', $entries->where('user_id', $user->id)->pluck('id'))
                ->get()->keyBy('id')->map->forPage()->all(),
            'invites' => $group->owner_id === $user->id
                ? Invite::open()->where('group_id', $group->id)->latest('id')->get(['id', 'label', 'expires_at'])
                : [],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate(['name' => ['required', 'string', 'max:40']]);
        $this->mustBeFree($user);

        DB::transaction(function () use ($user, $data): void {
            Group::create(['name' => $data['name'], 'owner_id' => $user->id])->admit($user);
        });

        return $this->done("{$data['name']} is ready. Set the monthly cap next.");
    }

    public function cap(Request $request, string $month): RedirectResponse
    {
        $group = $this->group($request);
        $key = $this->month($month)->format('Y-m');
        $amount = Money::paise((string) $request->validate(['amount' => ['required', new Rupees(allowZero: true)]])['amount']);
        $group->caps()->updateOrCreate(['month' => $key], ['amount' => $amount]);

        return $this->done('Monthly cap saved.');
    }

    public function invite(Request $request): RedirectResponse
    {
        $group = $this->owned($request);
        $data = $request->validate(['label' => ['required', 'string', 'max:80']]);
        [, $link] = Invite::issue($data['label'], $request->user(), group: $group);
        Inertia::flash('inviteLink', $link);

        return back();
    }

    public function revoke(Request $request, Invite $invite): RedirectResponse
    {
        abort_unless($invite->group_id === $this->owned($request)->id, 404);
        $invite->delete();

        return $this->done('Invite cancelled.');
    }

    /** Leave, or for the one who runs the group, remove somebody. */
    public function depart(Request $request, User $user): RedirectResponse
    {
        $group = $this->group($request);
        $me = $request->user();
        abort_unless($user->group_id === $group->id && ($user->is($me) || $group->owner_id === $me->id), 404);
        $group->depart($user);

        Inertia::flash('toast', ['type' => 'success', 'message' => $user->is($me) ? "You left {$group->name}." : "{$user->name} was removed."]);

        return to_route('group');
    }

    /** One link for both cases: new people sign up with it, people with an account just join. */
    public function joining(Request $request): Response|RedirectResponse
    {
        $token = $request->query('invite');
        $user = $request->user();

        if (! $user) {
            redirect()->setIntendedUrl($request->fullUrl());

            return to_route('register', ['invite' => $token]);
        }

        $invite = Invite::findOpen($token);

        // Someone who has just signed up with this link is already in.
        if (! $invite?->group && $user->group_id) {
            return to_route('group');
        }

        if ($invite?->group && $invite->group_id === $user->group_id) {
            Inertia::flash('toast', ['type' => 'info', 'message' => 'You are already in this group. Send the link to the person it is for.']);

            return to_route('group');
        }

        return Inertia::render('group-join', [
            'invite' => $invite?->group ? $token : null,
            'name' => $invite?->group?->name,
            'current' => $user->group?->name,
        ]);
    }

    public function join(Request $request): RedirectResponse
    {
        $user = $request->user();
        $this->mustBeFree($user);

        $name = DB::transaction(function () use ($request, $user): string {
            $invite = Invite::findOpen($request->input('invite'));

            if (! $invite?->group || ! $invite->claim()) {
                throw ValidationException::withMessages(['invite' => 'This invite has been used or has expired. Ask for a new link.']);
            }

            $invite->group->admit($user);
            $invite->update(['used_by' => $user->id]);

            return $invite->group->name;
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => "You joined {$name}."]);

        return to_route('group');
    }

    private function mustBeFree(User $user): void
    {
        if ($user->group_id) {
            throw ValidationException::withMessages(['invite' => 'Leave your current group first.', 'name' => 'You are already in a group.']);
        }
    }

    private function group(Request $request): Group
    {
        return $request->user()->group ?? abort(404);
    }

    private function owned(Request $request): Group
    {
        $group = $this->group($request);
        abort_unless($group->owner_id === $request->user()->id, 404);

        return $group;
    }

    private function month(string $month): CarbonImmutable
    {
        abort_unless(preg_match('/^20\d\d-(0[1-9]|1[0-2])$/D', $month) === 1, 404);

        return CarbonImmutable::createFromFormat('!Y-m', $month);
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
