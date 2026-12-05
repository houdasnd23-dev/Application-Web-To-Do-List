<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        DB::statement("
            CREATE OR REPLACE VIEW vue_avancement_projet AS
            SELECT p.id AS id_projet, p.name AS nom,
                   COUNT(t.id) AS nb_taches,
                   COALESCE(SUM(t.status = 'termine'), 0) AS nb_terminees,
                   ROUND(100 * COALESCE(SUM(t.status = 'termine'), 0) / NULLIF(COUNT(t.id), 0), 2) AS avancement
            FROM projects p
            LEFT JOIN `columns` c ON c.project_id = p.id
            LEFT JOIN tasks t ON t.column_id = c.id
            GROUP BY p.id, p.name
        ");

        DB::statement("
            CREATE OR REPLACE VIEW vue_statistiques AS
            SELECT (SELECT COUNT(*) FROM projects) AS nb_projets,
                   COUNT(*) AS nb_taches,
                   ROUND(100 * SUM(status = 'termine') / NULLIF(COUNT(*), 0), 2) AS taux_achevement
            FROM tasks
        ");

        DB::statement("
            CREATE OR REPLACE VIEW vue_taches_en_retard AS
            SELECT t.*, c.project_id AS projet_id
            FROM tasks t
            JOIN `columns` c ON c.id = t.column_id
            WHERE t.due_date < CURDATE() AND t.status <> 'termine'
        ");
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        DB::statement('DROP VIEW IF EXISTS vue_taches_en_retard');
        DB::statement('DROP VIEW IF EXISTS vue_statistiques');
        DB::statement('DROP VIEW IF EXISTS vue_avancement_projet');
    }
};