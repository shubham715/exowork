<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CandidateSkillsSeeder extends Seeder
{
    public function run(): void
    {
        $skills = ['Communication', 'Customer service', 'Computer basics', 'Data entry', 'Microsoft Excel',
            'Sales', 'Retail operations', 'Cash handling', 'Inventory management', 'Warehouse operations',
            'Packing', 'Machine operation', 'Quality inspection', 'Electrical maintenance', 'Welding',
            'Fitting', 'CNC operation', 'Automobile repair', 'Driving', 'Delivery operations', 'Housekeeping',
            'Food preparation', 'Sewing', 'Teamwork', 'Problem solving'];
        foreach ($skills as $order => $name) {
            DB::table('master_options')->insertOrIgnore([
                'type'=>'skill', 'slug'=>Str::slug($name), 'name'=>$name, 'sort_order'=>$order + 1,
                'is_active'=>true, 'created_at'=>now(), 'updated_at'=>now(),
            ]);
        }
    }
}
