<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class IndustrySkillsController extends Controller
{
    public function index(Request $request) {
        abort_unless($request->user()->hasPermission('masters.manage'), 403);
        $skills = DB::table('industry_skills as link')->join('master_options as skill','skill.id','=','link.skill_option_id')
            ->where('skill.type','skill')->orderBy('skill.name')->get(['link.industry_option_id','skill.id','skill.name','skill.is_active'])->groupBy('industry_option_id');
        $industries = DB::table('master_options')->where('type','industry')->orderBy('sort_order')->orderBy('name')->get(['id','name','is_active'])
            ->map(fn($industry)=>[...get_object_vars($industry),'skills'=>$skills->get($industry->id,collect())->map(fn($skill)=>['id'=>$skill->id,'name'=>$skill->name,'is_active'=>(bool)$skill->is_active])->values()]);
        return response()->json(['industries'=>$industries]);
    }

    public function update(Request $request, int $industry) {
        abort_unless($request->user()->hasPermission('masters.manage'), 403);
        abort_unless(DB::table('master_options')->where('id',$industry)->where('type','industry')->exists(),404);
        $data = $request->validate(['skills'=>'present|nullable|string|max:20000']);
        $names = collect(preg_split('/[,\r\n]+/', $data['skills'] ?? ''))->map(fn($name)=>preg_replace('/\s+/u',' ',trim($name)))
            ->filter()->unique(fn($name)=>mb_strtolower($name))->values();
        if ($names->count() > 100 || $names->contains(fn($name)=>mb_strlen($name)>80 || !Str::slug($name))) {
            throw ValidationException::withMessages(['skills'=>'Add up to 100 comma-separated skills, with at most 80 characters per skill.']);
        }
        DB::transaction(function() use ($names,$industry) {
            $ids=[];
            foreach ($names as $name) {
                $slug=Str::slug($name);
                DB::table('master_options')->insertOrIgnore(['type'=>'skill','slug'=>$slug,'name'=>$name,'sort_order'=>0,'is_active'=>true,'created_at'=>now(),'updated_at'=>now()]);
                $id=DB::table('master_options')->where('type','skill')->where('slug',$slug)->value('id');
                DB::table('master_options')->where('id',$id)->update(['is_active'=>true,'updated_at'=>now()]);
                $ids[]=$id;
            }
            DB::table('industry_skills')->where('industry_option_id',$industry)->delete();
            foreach (array_unique($ids) as $id) DB::table('industry_skills')->insert(['industry_option_id'=>$industry,'skill_option_id'=>$id]);
        });
        return response()->json(['message'=>'Industry skills saved.']);
    }
}
