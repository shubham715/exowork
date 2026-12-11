<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('industry_skills', function (Blueprint $table) {
            $table->foreignId('industry_option_id')->constrained('master_options')->cascadeOnDelete();
            $table->foreignId('skill_option_id')->constrained('master_options')->cascadeOnDelete();
            $table->primary(['industry_option_id', 'skill_option_id']);
        });
        $choices = [
            'Manufacturing'=>['Machine operation','Quality inspection','Electrical maintenance','Welding','Fitting','CNC operation','Packing','Teamwork'],
            'Logistics'=>['Warehouse operations','Inventory management','Packing','Driving','Delivery operations','Computer basics','Teamwork'],
            'Retail'=>['Customer service','Sales','Retail operations','Cash handling','Inventory management','Communication'],
            'Automotive'=>['Automobile repair','Electrical maintenance','Welding','Fitting','Quality inspection','Customer service'],
            'IT-ITES'=>['Computer basics','Data entry','Microsoft Excel','Communication','Customer service','Problem solving'],
            'Hospitality'=>['Housekeeping','Food preparation','Customer service','Communication','Cash handling','Teamwork'],
        ];
        foreach ($choices as $name=>$skills) {
            $industry = DB::table('master_options')->where('type','industry')->where('name',$name)->value('id');
            if (! $industry) continue;
            foreach ($skills as $skill) {
                $id = DB::table('master_options')->where('type','skill')->where('slug',Str::slug($skill))->value('id');
                if ($id) DB::table('industry_skills')->insertOrIgnore(['industry_option_id'=>$industry,'skill_option_id'=>$id]);
            }
        }
    }
    public function down(): void { Schema::dropIfExists('industry_skills'); }
};
