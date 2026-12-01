<?php

return [
    // Limits are evaluated against the client IP before routing or session access.
    'ip_burst_per_ten_seconds' => 60,
    'ip_per_minute' => 300,
    'ip_writes_per_minute' => 90,

    'catalog_per_minute' => 60,
    'login_ip_per_minute' => 20,

    // Separate account budgets allow shoppers and staff to share the same IP.
    'marketplace_api' => ['per_minute' => 60, 'writes_per_minute' => 20],
    'admin_api' => ['per_minute' => 120, 'writes_per_minute' => 30],
    'analytics_per_minute' => 24,
];
