<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // dump : colonnes.statut_associe
        Schema::table('columns', function (Blueprint $table) {
            $table->enum('status', ['a_faire', 'en_cours', 'termine'])->default('a_faire')->after('name');
        });

        // dump : taches.statut (calculé depuis la colonne, voir triggers)
        Schema::table('tasks', function (Blueprint $table) {
            $table->enum('status', ['a_faire', 'en_cours', 'termine'])->default('a_faire')->after('priority');
        });

        // dump : notifications.id_tache
        Schema::table('notifications', function (Blueprint $table) {
            $table->foreignId('task_id')->nullable()->after('user_id')
                  ->constrained('tasks')->cascadeOnDelete();
        });

        // Hypothèse : le CHECK vide du dump portait sur les dates (à vérifier avec SHOW CREATE TABLE projets;)
        DB::statement('ALTER TABLE projects ADD CONSTRAINT chk_projects_dates
                       CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE projects DROP CONSTRAINT chk_projects_dates');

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