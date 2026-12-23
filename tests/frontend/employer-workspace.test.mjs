import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const result = await build({entryPoints:['resources/js/pages/employer/EmployerWorkspace.jsx'],bundle:true,write:false,platform:'node',format:'cjs',loader:{'.css':'empty'},external:['react','react-dom','react-router-dom','axios','lucide-react'],plugins:[{name:'fixture',setup(builder){builder.onLoad({filter:/EmployerWorkspace\.jsx$/},async({path})=>{let s=await readFile(path,'utf8');const start=s.indexOf('export function useEmployerWorkspace()'),end=s.indexOf('export default function EmployerWorkspace',start);return {loader:'jsx',contents:s.slice(0,start)+'export function useEmployerWorkspace(){return globalThis.employerFixture;}\n'+s.slice(end)};});}}]});
const module={exports:{}};
new Function('require','module','exports',result.outputFiles[0].text)(createRequire(import.meta.url),module,module.exports);
const Workspace=module.exports.default;
const data={employer:{name:'Fixture company',code:'TEST',status:'pending'},jobs:[],interviews:[],placements:[],summary:{active_jobs:0,draft_jobs:0,candidates:0,interviews:0,joined:0}};
function render(page,fixture=data,path='/employer/dashboard'){
 globalThis.employerFixture={data:fixture,loading:false,error:'',setData(){},setError(){},load(){}};
 return renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:[path]},React.createElement(Routes,null,React.createElement(Route,{path:'/employer/talent/:jobId',element:React.createElement(Workspace,{page})}),React.createElement(Route,{path:'*',element:React.createElement(Workspace,{page})}))));
}
test('dashboard exposes useful hiring tasks without claiming pending verification is approved',()=>{const html=render('dashboard');assert.match(html,/Jobs and hiring/);assert.match(html,/Next interviews/);assert.match(html,/Pending company verification/);assert.doesNotMatch(html,/Company verified/);});

test('company profile combines profile details and the next verification action',()=>{
 const employer={...data.employer,legal_name:'Fixture',industry:'Retail',description:'Example',address:'Test',state:'Rajasthan',district:'Jaipur',pincode:'302001'};
 const incomplete=render('company');
 assert.match(incomplete,/>Company Profile<\/h1>/);
 for(const section of ['company','contact','address','verification']) assert.ok(incomplete.includes('data-section="'+section+'"'));
 assert.match(incomplete,/Complete profile/);
 assert.match(incomplete,/Upload document/);
 assert.doesNotMatch(incomplete,/company-edit|<textarea/);
 assert.match(render('company',{...data,employer}),/Create job draft/);
 const rejected=render('company',{...data,employer:{...employer,status:'rejected',review_remarks:'Replace proof'}});
 assert.match(rejected,/Replace proof/);
 assert.doesNotMatch(rejected,/Post a new job/);
 assert.match(render('company',{...data,employer:{...employer,status:'verified'}}),/Post a new job/);
});

test('dashboard separates profile completeness from the approval decision',()=>{
 const employer={...data.employer,legal_name:'Fixture',industry:'Retail',description:'Example',address:'Test',state:'Rajasthan',district:'Jaipur',pincode:'302001'};
 assert.match(render('dashboard'),/Profile incomplete/);
 const pending=render('dashboard',{...data,employer});
 assert.match(pending,/Profile complete/);
 assert.match(pending,/Pending company verification/);
 const rejected=render('dashboard',{...data,employer:{...employer,status:'rejected',review_remarks:'Correct the address'}});
 assert.match(rejected,/Changes requested/);
 assert.match(rejected,/Correct the address/);
 assert.doesNotMatch(rejected,/Company verified/);
 const approved=render('dashboard',{...data,employer:{...employer,status:'verified'}});
 assert.match(approved,/Company verified/);
 assert.doesNotMatch(approved,/Publishing requires approval/);
});

test('dashboard excludes drafts from posting statistics and links to job creation',()=>{
 const jobs=['published','paused','draft'].map((status,id)=>({id,title:'Test role',status,openings:4,applications_count:3}));
 const html=render('dashboard',{...data,jobs});
 for(const [label,count] of [['Posted jobs',2],['Active jobs',1],['Active openings',4],['Applications',6]]){
   assert.ok(html.includes('<label>'+label+'</label><strong>'+count+'</strong>'));
 }
 assert.match(html,/Post a new job/);
 assert.match(html,/Continue draft/);
 assert.match(html,/View stats/);
});

test('job creation starts with a dedicated title prompt, icon options and only role fields',()=>{
 const html=render('jobs/new',data,'/employer/jobs/new');
 assert.match(html,/What role are you hiring for/);
 assert.equal((html.match(/id="job-title"/g)||[]).length,1);
 assert.ok(html.indexOf('id="job-title"') < html.indexOf('id="job-department"'));
 assert.match(html,/id="job-job_type"[^]*?<svg[^]*?Full-Time/);
 assert.doesNotMatch(html,/id="job-(salary_min|location|skills|description|application_deadline)"/);
 assert.match(html,/Step 1 of 7/);
 assert.match(html,/Up next · Workplace/);
 assert.match(html,/Job preview/);
});

test('night shifts and internship duration are specific to the job type',()=>{
 const start = job_type=>render('jobs/new',data,{pathname:'/employer/jobs/new',state:{template:{job_type}}});
 for (const type of ['Full-Time','Part-Time']) {
   const html = start(type);
   assert.match(html,/id="job-night_shift"/);
   assert.doesNotMatch(html,/id="job-internship_months"/);
 }
 const html = start('Internship');
 assert.match(html,/id="job-internship_months"/);
 assert.doesNotMatch(html,/id="job-night_shift"/);
 assert.match(html,/Stipend &amp; benefits/);
});

test('job editor keeps the review note with the employer and leaves draft saving available',()=>{
 const employer={...data.employer,status:'rejected',review_remarks:'Correct the email address',photo_url:'/example.png'};
 const html=render('jobs/new',{...data,employer},'/employer/jobs/new');
 assert.match(html,/class="job-company"[^]*?Review required[^]*?Correct the email address[^]*?href="\/employer\/company"/);
 assert.equal(html.split('Correct the email address').length,2);
 assert.match(html,/src="\/example.png"/);
 assert.match(html,/Save draft/);
 assert.doesNotMatch(html,/employer-step-intro|employer-section-count/);
});

test('approved employer can create a job without an approval warning',()=>{const html=render('jobs/new',{...data,employer:{...data.employer,status:'verified'}},'/employer/jobs/new');assert.match(html,/Create job requirement/);assert.match(html,/>Verified</);assert.doesNotMatch(html,/Approval needed to publish|Pending verification|Company approval is required/);});

test('pending employer still sees the publishing approval requirement',()=>{const html=render('jobs/new',data,'/employer/jobs/new');assert.match(html,/Pending verification/);assert.match(html,/Approval needed to publish/);});
test('candidate pool starts with saved job requirements and does not invent released records',()=>{const html=render('talent',{...data,jobs:[{id:1,title:'Operator'}],candidate_pool:[]});assert.match(html,/Select a job/);assert.match(html,/\/employer\/talent\/1/);assert.doesNotMatch(html,/Learner|Asha/);});
test('job-scoped pool paginates saved candidate records',()=>{const pool=Array.from({length:55},(_,i)=>({candidate_id:i+1,job_post_id:1,first_name:`Learner${i+1}`,last_name:'Test',title:'Operator',status:'shortlisted'}));const html=render('talent',{...data,jobs:[{id:1,title:'Operator'}],candidate_pool:pool},'/employer/talent/1');assert.match(html,/55 candidate records/);assert.match(html,/Page 1 of 3/);assert.equal((html.match(/<article class="tp-candidate /g)||[]).length,20);assert.doesNotMatch(html,/Learner21/);});
test('job filter uses record IDs even when titles are identical',()=>{const pool=[1,2].map(id=>({job_post_id:id,candidate_id:id,first_name:`Learner${id}`,last_name:'Test',title:'Operator',status:'shortlisted'}));const html=render('talent',{...data,jobs:[{id:1,title:'Operator'},{id:2,title:'Operator'}],candidate_pool:pool},'/employer/talent/2');assert.match(html,/Learner2/);assert.doesNotMatch(html,/Learner1/);});
test('released interview records expose the connected WhatsApp and resume actions',()=>{const interviews=[{id:1,application_id:1,job_post_id:1,candidate_code:'EXO-CAN-000001',first_name:'Asha',last_name:'Sharma',title:'Operator',status:'scheduled'}];const html=render('interviews',{...data,interviews});assert.match(html,/Asha/);assert.match(html,/Send WhatsApp/);assert.match(html,/whatsapp-button/);assert.match(html,/employer-api\/applications\/1\/resume/);});

test('filtered jobs provide a clear empty state',()=>{const html=render('jobs',{...data,jobs:[{id:1,title:'Operator',status:'active'}]},'/employer/jobs?status=draft');assert.match(html,/match your filters/);});

test('job cards show recorded metrics and remaining days',()=>{const html=render('jobs',{...data,jobs:[{id:1,title:'Operator',status:'active',openings:2,applications_count:12,views_count:30,clicks_count:5,days_remaining:8,application_deadline:new Date(Date.now()+8*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})}]});assert.match(html,/Impressions/);assert.match(html,/5 clicks/);assert.match(html,/>12<\/strong>/);assert.match(html,/8 days left/);assert.match(html,/View stats/);assert.match(html,/Duplicate job/);assert.match(html,/View eligible candidates/);});

test('verified employer has no redundant company verification banner',()=>{const html=render('jobs',{...data,employer:{...data.employer,status:'verified'}});assert.doesNotMatch(html,/employer-verification|Company verified/);});
test('posted jobs paginate at twenty and expose management controls and state colors',()=>{const jobs=Array.from({length:45},(_,i)=>({id:i+1,title:`Role ${i+1}`,status:i%2?'paused':'active',openings:1,views_count:0}));const html=render('jobs',{...data,jobs});assert.equal((html.match(/<article class="posted-job-card/g)||[]).length,20);assert.match(html,/Page 1 of 3/);assert.match(html,/Filters/);assert.doesNotMatch(html,/Minimum offered salary|employer-job-filters/);assert.match(html,/Sort by/);assert.match(html,/job-state-paused/);assert.match(html,/Pause job/);assert.match(html,/Resume job/);});

test('expired job deadline does not claim to accept applications',()=>{const html=render('jobs',{...data,jobs:[{id:1,title:'Operator',status:'active',openings:1,applications_count:0,days_remaining:0,application_deadline:'2026-09-01'}]});assert.match(html,/Application deadline has passed/);assert.doesNotMatch(html,/Accepting applications/);});
