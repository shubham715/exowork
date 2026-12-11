<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class MasterDataController extends Controller
{
    public function index(): JsonResponse
    {
        $options = DB::table('master_options')->where('is_active', true)
            ->orderBy('sort_order')->orderBy('name')
            ->get(['id', 'type', 'slug', 'name'])
            ->groupBy('type');

        $skillIndustries = DB::table('industry_skills')->get()->groupBy('skill_option_id');
        return response()->json([
            'qualifications' => $options->get('qualification', collect())->values(),
            'experience_levels' => $options->get('experience_level', collect())->values(),
            'industries' => $options->get('industry', collect())->values(),
            'languages' => $options->get('language', collect())->values(),
            'candidate_skills' => $options->get('skill', collect())->values()->map(function ($skill) use ($skillIndustries) {
                $skill->industry_ids = $skillIndustries->get($skill->id,collect())->pluck('industry_option_id');
                return $skill;
            }),
            'states' => DB::table('states')->where('is_active', true)
                ->orderBy('sort_order')->orderBy('name')->get(['id', 'slug', 'name']),
        ]);
    }

    public function districtOptions(): JsonResponse
    {
        return response()->json(['districts' => DB::table('districts as d')
            ->join('states as s', 's.id', '=', 'd.state_id')
            ->where('d.is_active', true)->where('s.is_active', true)
            ->orderBy('d.name')->get(['d.id', 'd.name', 's.name as state'])]);
    }

    public function districts(string $slug): JsonResponse
    {
        $state = DB::table('states')->where('slug', $slug)->where('is_active', true)->first(['id', 'slug', 'name']);
        abort_unless($state, 404);

        return response()->json([
            'state' => $state,
            'districts' => DB::table('districts')->where('state_id', $state->id)
                ->where('is_active', true)->orderBy('sort_order')->orderBy('name')
                ->get(['id', 'slug', 'name']),
        ]);
    }
}
