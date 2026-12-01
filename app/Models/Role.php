<?php

namespace App\Models;

use App\Enums\MarketplaceRole;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** @property MarketplaceRole $name */
class Role extends Model
{
    use SoftDeletes;

    protected $fillable = ['name'];

    protected function casts(): array
    {
        return ['name' => MarketplaceRole::class];
    }

    /** @return BelongsToMany<Permission, $this> */
    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class);
    }

    /** @return BelongsToMany<User, $this> */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class);
    }
}
