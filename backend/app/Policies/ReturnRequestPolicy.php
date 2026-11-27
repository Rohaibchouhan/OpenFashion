<?php

namespace App\Policies;

use App\Models\ReturnRequest;
use App\Models\User;

class ReturnRequestPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isAdmin() || $user->hasPermission('returns', 'view');
    }

    public function view(User $user, ReturnRequest $returnRequest): bool
    {
        return $user->id === $returnRequest->user_id || $user->isAdmin();
    }

    public function update(User $user, ReturnRequest $returnRequest): bool
    {
        return $user->isAdmin() || $user->hasPermission('returns', 'edit');
    }
}
