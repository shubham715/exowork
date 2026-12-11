<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration {
    public function up(): void
    {
        // Additive catalogue: retain administrator labels, activation and existing links.
        $catalogue = [
            'Manufacturing' => ['Machine operation','Quality inspection','Electrical maintenance','Welding','Fitting','CNC operation','Packing','Teamwork'],
            'Logistics' => ['Warehouse operations','Inventory management','Packing','Driving','Delivery operations','Computer basics','Teamwork'],
            'Retail' => ['Customer service','Sales','Retail operations','Cash handling','Inventory management','Communication'],
            'Automotive' => ['Automobile repair','Electrical maintenance','Welding','Fitting','Quality inspection','Customer service'],
            'IT-ITES' => ['Computer basics','Data entry','Microsoft Excel','Communication','Customer service','Problem solving'],
            'Hospitality' => ['Housekeeping','Food preparation','Customer service','Communication','Cash handling','Teamwork'],
            'Agriculture' => ['Crop cultivation','Irrigation','Farm equipment operation','Harvesting','Organic farming','Soil management'],
            'Dairy and animal husbandry' => ['Dairy farming','Animal care','Milking','Feed management','Milk quality testing'],
            'Food processing' => ['Food processing','Food safety','Food packaging','Quality inspection','Cold storage operations'],
            'Textiles and apparel' => ['Sewing','Pattern making','Fabric cutting','Embroidery','Textile quality inspection','Garment finishing'],
            'Leather and footwear' => ['Leather cutting','Footwear stitching','Shoe assembly','Leather finishing','Quality inspection'],
            'Construction' => ['Masonry','Bar bending','Concrete work','Carpentry','Construction safety','Site supervision'],
            'Real estate' => ['Property sales','Property management','Customer service','Lead generation','Site coordination'],
            'Plumbing and sanitation' => ['Plumbing','Pipe fitting','Sanitary installation','Leak detection','Drainage maintenance'],
            'Electrical and power' => ['Electrical wiring','Electrical maintenance','Power distribution','Electrical safety','Meter installation'],
            'Electronics and hardware' => ['Electronics assembly','Circuit testing','Soldering','Hardware repair','PCB assembly'],
            'Renewable energy' => ['Solar panel installation','Solar maintenance','Wind turbine maintenance','Electrical safety','Energy auditing'],
            'Oil and gas' => ['Plant operation','Pipeline maintenance','Instrumentation','Industrial safety','Equipment inspection'],
            'Mining and minerals' => ['Mining equipment operation','Mineral processing','Mine safety','Equipment maintenance','Surveying'],
            'Iron and steel' => ['Furnace operation','Metal fabrication','Welding','Rolling mill operation','Quality inspection'],
            'Chemicals and fertilizers' => ['Chemical processing','Laboratory testing','Chemical safety','Plant operation','Quality inspection'],
            'Plastics and rubber' => ['Injection moulding','Extrusion operation','Rubber processing','Mould maintenance','Quality inspection'],
            'Furniture and interiors' => ['Carpentry','Furniture assembly','Upholstery','Wood finishing','Interior installation'],
            'Gems and jewellery' => ['Jewellery making','Gemstone cutting','Jewellery polishing','Jewellery sales','Quality inspection'],
            'Handicrafts' => ['Hand embroidery','Pottery','Weaving','Craft finishing','Product packaging'],
            'Printing and packaging' => ['Printing machine operation','Graphic design','Packaging design','Binding','Quality inspection'],
            'Healthcare' => ['Patient care','Nursing assistance','Medical records','First aid','Hospital hygiene','Laboratory assistance'],
            'Pharmaceuticals' => ['Pharmaceutical production','Pharmacy assistance','Good manufacturing practices','Quality control','Medical sales'],
            'Beauty and wellness' => ['Hair styling','Beauty therapy','Makeup','Skin care','Salon management','Fitness training'],
            'Education and training' => ['Teaching','Lesson planning','Student counselling','Training delivery','Classroom management','Digital learning'],
            'Banking and financial services' => ['Banking operations','Customer service','Loan processing','Financial documentation','Cash handling','KYC verification'],
            'Insurance' => ['Insurance sales','Claims processing','Policy servicing','Customer service','Risk assessment'],
            'Accounting and taxation' => ['Bookkeeping','Tally','GST filing','Payroll processing','Microsoft Excel','Financial reporting'],
            'Software and technology' => ['Web development','Software testing','Programming','Database management','Cloud computing','Technical support'],
            'Telecommunications' => ['Telecom installation','Network maintenance','Fibre optic splicing','Customer service','Technical support'],
            'BPO and customer support' => ['Voice support','Chat support','Email support','Customer service','CRM software','Communication'],
            'Sales and business development' => ['Sales','Lead generation','Field sales','Negotiation','CRM software','Client relationship management'],
            'Marketing and advertising' => ['Digital marketing','Social media marketing','Search engine optimization','Content writing','Campaign management','Market research'],
            'Media and entertainment' => ['Video editing','Photography','Graphic design','Animation','Audio production','Content production'],
            'E-commerce' => ['Order processing','Product listing','Inventory management','Customer service','Delivery operations','Marketplace operations'],
            'Transport and driving' => ['Driving','Commercial vehicle driving','Route planning','Vehicle maintenance','Road safety'],
            'Aviation and airports' => ['Ground handling','Passenger assistance','Cargo handling','Airport operations','Customer service'],
            'Shipping and maritime' => ['Cargo handling','Port operations','Marine maintenance','Shipping documentation','Maritime safety'],
            'Travel and tourism' => ['Tour planning','Travel booking','Tour guiding','Customer service','Ticketing'],
            'Restaurants and catering' => ['Cooking','Food preparation','Food safety','Food service','Kitchen operations','Cash handling'],
            'Security services' => ['Security guarding','Access control','CCTV monitoring','Fire safety','Emergency response'],
            'Facility management' => ['Housekeeping','Building maintenance','Cleaning equipment operation','Electrical maintenance','Pest control'],
            'Domestic services' => ['Home cleaning','Cooking','Child care','Elder care','Laundry'],
            'Human resources and recruitment' => ['Recruitment','Candidate screening','HR operations','Payroll processing','Employee onboarding'],
            'Office administration' => ['Office administration','Data entry','Computer basics','Microsoft Excel','Document management','Reception'],
            'Legal services' => ['Legal documentation','Legal research','Case coordination','Contract drafting','Office administration'],
            'Social and community services' => ['Community outreach','Field surveys','Social work','Programme coordination','Counselling'],
            'Sports and fitness' => ['Fitness training','Sports coaching','Personal training','First aid','Facility operations'],
            'Environment and waste management' => ['Waste segregation','Recycling operations','Water treatment','Environmental monitoring','Waste collection'],
            'Water and utilities' => ['Water treatment','Pump operation','Pipe maintenance','Meter reading','Utility maintenance'],
        ];
        DB::transaction(function () use ($catalogue) {
            foreach ($catalogue as $order => $skills) {
                $industry = $this->option('industry', $order);
                foreach ($skills as $skill) {
                    DB::table('industry_skills')->insertOrIgnore([
                        'industry_option_id' => $industry, 'skill_option_id' => $this->option('skill', $skill),
                    ]);
                }
            }
        });
    }

    private function option(string $type, string $name): int
    {
        $slug = Str::slug($name);
        $existing = DB::table('master_options')->where('type', $type)
            ->where(fn ($q) => $q->where('slug', $slug)->orWhere('name', $name))->value('id');
        if ($existing) return (int) $existing;
        DB::table('master_options')->insertOrIgnore(['type' => $type, 'slug' => $slug, 'name' => $name,
            'sort_order' => 100, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        return (int) DB::table('master_options')->where('type', $type)->where('slug', $slug)->value('id');
    }

    public function down(): void
    {
        // Preserve choices referenced by candidates and administrator edits.
    }
};
