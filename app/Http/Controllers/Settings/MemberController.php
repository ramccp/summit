<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Invite;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Who may join. Shows names only, never anything a member has recorded. */
class MemberController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('settings/members', [
            'members' => User::orderBy('id')->get(['id', 'name', 'is_admin']),
            'invites' => Invite::open()->whereNull('group_id')->latest('id')->get(['id', 'label', 'expires_at']),
            'openSignup' => Setting::enabled('open_signup'),
        ]);
    }

    public function invite(Request $request): RedirectResponse
    {
        $data = $request->validate(['label' => ['required', 'string', 'max:80']]);
        [, $link] = Invite::issue($data['label'], $request->user());

        Inertia::flash('inviteLink', $link);

        return to_route('members.index');
    }

    public function revoke(Invite $invite): RedirectResponse
    {
        abort_if($invite->group_id !== null, 404);
        $invite->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Invite cancelled.']);

        return to_route('members.index');
    }

    public function signup(Request $request): RedirectResponse
    {
        $on = $request->validate(['on' => ['required', 'boolean']])['on'];
        Setting::switch('open_signup', (bool) $on);
        Inertia::flash('toast', ['type' => 'success', 'message' => $on ? 'Anyone can sign up now.' : 'Sign-up is by invite only.']);

        return to_route('members.index');
    }
}
