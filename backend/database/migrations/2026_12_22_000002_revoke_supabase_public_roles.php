<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Supabase lets anyone holding the public (anon) key query the public schema
 * directly. Laravel owns all data (CLAUDE.md §1) and the frontend never reads
 * tables through Supabase, so its anon and authenticated roles need no access.
 * Row level security already blocks them; this removes the grants as well, so
 * a policy added by mistake later still can't expose anything. Also covers
 * tables created later. Does nothing where those roles don't exist (tests, a
 * self-hosted Postgres).
 */
return new class extends Migration
{
    private const ROLES = ['anon', 'authenticated'];

    public function up(): void
    {
        foreach ($this->roles() as $role) {
            DB::statement("revoke all on all tables in schema public from {$role}");
            DB::statement("revoke all on all sequences in schema public from {$role}");
            DB::statement("revoke all on all functions in schema public from {$role}");
            DB::statement("alter default privileges in schema public revoke all on tables from {$role}");
            DB::statement("alter default privileges in schema public revoke all on sequences from {$role}");
            DB::statement("alter default privileges in schema public revoke all on functions from {$role}");
        }
    }

    public function down(): void
    {
        // Deliberately left revoked: granting the public key access again is
        // never a safe rollback.
    }

    /** @return list<string> */
    private function roles(): array
    {
        if (DB::getDriverName() !== 'pgsql') {
            return [];
        }

        return collect(self::ROLES)
            ->filter(fn (string $role) => DB::selectOne('select 1 as found from pg_roles where rolname = ?', [$role]) !== null)
            ->values()
            ->all();
    }
};
