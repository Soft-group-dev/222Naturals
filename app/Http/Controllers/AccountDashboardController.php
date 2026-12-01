<?php

namespace App\Http\Controllers;

use App\Services\MarketplaceNavigation;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AccountDashboardController extends Controller
{
    public function __invoke(Request $request, MarketplaceNavigation $navigation): Response
    {
        $user = $this->authenticatedUser($request);
        $menu = $navigation->forUser($user);
        $vendor = $menu['canSupply'] ? $user->vendorProfile()->first([
            'id', 'user_id', 'company_name', 'license_number', 'factory_address', 'kyb_status', 'kyb_note',
        ]) : null;

        return Inertia::render('account-dashboard', [
            'sidebarNavigation' => $menu,
            'vendor' => $vendor,
        ]);
    }
}
