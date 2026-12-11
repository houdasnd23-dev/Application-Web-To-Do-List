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

        DB::unprepared("
            CREATE TRIGGER trg_tasks_before_insert BEFORE INSERT ON tasks FOR EACH ROW
            BEGIN
                SET NEW.status = (SELECT status FROM `columns` WHERE id = NEW.column_id);
            END
        ");

        DB::unprepared("
            CREATE TRIGGER trg_tasks_before_update BEFORE UPDATE ON tasks FOR EACH ROW
            BEGIN
                IF NEW.column_id <> OLD.column_id THEN
                    SET NEW.status = (SELECT status FROM `columns` WHERE id = NEW.column_id);
                END IF;
            END
        ");
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        DB::unprepared('DROP TRIGGER IF EXISTS trg_tasks_before_update');
        DB::unprepared('DROP TRIGGER IF EXISTS trg_tasks_before_insert');
    }
};