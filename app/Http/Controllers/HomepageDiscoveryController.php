<?php
namespace App\Http\Controllers;

use App\Services\JobLocations;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class HomepageDiscoveryController extends Controller
{
    public function logos() {
        return response()->json(['logos' => DB::table('company_logos')->orderBy('id')->get(['id','name','updated_at'])->map(function ($logo) {
            $logo->image_url = '/public-api/company-logos/'.$logo->id.'/image?v='.strtotime($logo->updated_at);
            return $logo;
        })])->header('Cache-Control', 'no-store');
    }
    public function image(int $id) {
        $logo = DB::table('company_logos')->find($id);
        abort_unless($logo && Storage::disk('local')->exists($logo->image_path), 404);
        return response()->file(Storage::disk('local')->path($logo->image_path));
    }
    public function saveLogo(Request $request) {
        abort_unless($request->user()->hasPermission('masters.manage'), 403);
        $request->validate(['images'=>'required|array|min:1|max:20','images.*'=>'required|image|mimes:png,jpg,jpeg,webp|max:2048']);
        $paths = [];
        $addedIds = [];
        try {
            DB::transaction(function () use ($request, &$paths, &$addedIds) {
                foreach ($request->file('images') as $image) {
                    $paths[] = $path = $image->store('company-logos', 'local');
                    $addedIds[] = DB::table('company_logos')->insertGetId([
                        'name'=>mb_substr(pathinfo($image->getClientOriginalName(), PATHINFO_FILENAME),0,255),
                        'image_path'=>$path, 'sort_order'=>0, 'created_at'=>now(), 'updated_at'=>now(),
                    ]);
                }
            });
        } catch (\Throwable $exception) {
            Storage::disk('local')->delete($paths);
            throw $exception;
        }
        $added = $this->logos()->getData(true)['logos'];
        $added = array_values(array_filter($added, fn($logo) => in_array($logo['id'], $addedIds, true)));
        return response()->json(['message'=>'Logos uploaded.', 'count'=>count($paths), 'logos'=>$added],201);
    }
    public function deleteLogo(Request $request, int $id) {
        abort_unless($request->user()->hasPermission('masters.manage'),403);
        $logo=DB::table('company_logos')->find($id);
        abort_unless($logo,404);
        DB::table('company_logos')->delete($id);
        Storage::disk('local')->delete($logo->image_path);
        return response()->json(['message'=>'Company logo removed.']);
    }
    public function jobs(Request $request) {
        $data=$request->validate(['q'=>'nullable|string|max:100','location'=>'nullable|string|max:100','experience'=>'nullable|in:fresher,experienced','page'=>'nullable|integer|min:1','workplace'=>'nullable|in:remote','job_type'=>'nullable|in:Full-Time,Part-Time,Contract,Internship,Freelance']);
        $query=DB::table('job_posts as j')->join('employers as e','e.id','=','j.employer_id')
            ->where('j.status','active')->whereNull('j.deleted_at')->whereNull('e.deleted_at')
            ->whereNotIn('e.status',['inactive','rejected'])
            ->where(fn($q)=>$q->whereNull('j.application_deadline')->orWhereDate('j.application_deadline','>=',today()));
        if ($term=trim($data['q']??'')) $query->where(fn($q)=>$q->where('j.title','like','%'.$term.'%')->orWhere('j.skills','like','%'.$term.'%')->orWhere('e.name','like','%'.$term.'%'));
        if ($place = trim($data['location'] ?? '')) {
            $pattern = '%'.$place.'%';
            $query->where(function ($q) use ($pattern) {
                $q->where('j.location', 'like', $pattern)->orWhere('j.district', 'like', $pattern)->orWhere('j.state', 'like', $pattern);
                if ($q->getConnection()->getDriverName() === 'sqlite') {
                    $q->orWhereRaw("exists (select 1 from json_tree(j.hiring_locations) as places where places.type = 'text' and places.atom like ?)", [$pattern]);
                } else {
                    $q->orWhereRaw("json_search(lower(j.hiring_locations), 'one', lower(?)) is not null", [$pattern]);
                }
            });
        }
        if (!empty($data['workplace'])) $query->whereIn('j.workplace_type',['Remote','Hybrid']);
        if (!empty($data['job_type'])) $query->where('j.job_type',$data['job_type']);
        if (!empty($data['experience'])) {
            $query->where(function($q) use ($data) {
                $fresher = "(LOWER(j.experience) LIKE '%fresher%' OR LOWER(j.experience) LIKE '%no experience%' OR LOWER(j.experience) LIKE '0%')";
                $q->whereRaw($data['experience']==='fresher' ? $fresher : 'NOT '.$fresher);
            });
        }
        $jobs = $query->orderByDesc('j.created_at')->orderByDesc('j.id')->select(['j.id','j.title','e.name as company','j.location','j.district','j.state','j.experience','j.salary_min','j.salary_max','j.salary_type','j.average_incentive','j.job_type','j.workplace_type','j.hiring_locations','j.industry','j.openings'])->paginate(9);
        return response()->json($jobs->through(function ($job) {
            $job->hiring_locations = JobLocations::additional($job);
            return $job;
        }));
    }
}
