<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('columns', function (Blueprint $table) {
            $table->string('status', 20)->default('a_faire')->after('name');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->string('status', 20)->default('a_faire')->after('priority');
        });

        Schema::table('notifications', function (Blueprint $table) {
            $table->foreignId('task_id')->nullable()->after('user_id')
                  ->constrained('tasks')->cascadeOnDelete();
        });

        // Données existantes : le statut vient du nom de la colonne
        DB::table('columns')->where('name', 'En cours')->update(['status' => 'en_cours']);
        DB::table('columns')->where('name', 'Terminé')->update(['status' => 'termine']);

        DB::statement('UPDATE tasks SET status = (SELECT status FROM columns WHERE columns.id = tasks.column_id)');

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE projects ADD CONSTRAINT chk_projects_dates
                           CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)');
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE projects DROP CONSTRAINT chk_projects_dates');
        }

        Schema::table('notifications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('task_id');
        });
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropColumn('status');
        });
        Schema::table('columns', function (Blueprint $table) {
            $table->dropColumn('status');
        });
    }
};