import BackendMembers from './pages/admin/BackendMembers.jsx';
import BackendWorkspace from './pages/auth/BackendWorkspace.jsx';
import CandidateNotifications from './pages/admin/CandidateNotifications.jsx';
import BatchStats from './pages/center/BatchStats.jsx';
import HowItWorks from "./pages/public/HowItWorks.jsx";
import WebsiteEnquiries from "./pages/admin/WebsiteEnquiries.jsx";
import RegistrationGate from './features/auth/components/RegistrationGate.jsx';
import HeroSlides from './pages/admin/HeroSlides.jsx';
import EmploymentJourney from './pages/candidate/EmploymentJourney.jsx';
import WhatsAppManagement from './pages/admin/WhatsAppManagement.jsx';
import DataManagement from './pages/admin/DataManagement.jsx';
import EligibleCandidates from './pages/employer/EligibleCandidates.jsx';
import EmployerStats from './pages/admin/EmployerStats.jsx';
import EmployerPassword from './pages/employer/EmployerPassword.jsx';
import AccountPassword from './pages/auth/AccountPassword.jsx';
import React,{createContext,useContext,useState}from'react';
import{Routes,Route,Navigate}from'react-router-dom';
import Landing from'./pages/public/Landing.jsx';
import PublicJobs from './pages/public/PublicJobs.jsx';
import SharedJob from './pages/public/SharedJob.jsx';
import Login from'./pages/auth/Login.jsx';
import AdminLogin from'./pages/auth/AdminLogin.jsx';
import CandidateRegistration from'./pages/candidate/CandidateRegistrationV2.jsx';
import TrainingCenterRegistration from'./pages/center/TrainingCenterRegistration.jsx';
import CenterOnboarding from'./pages/center/CenterOnboarding.jsx';
import {ProfilePasswordPage} from './components/ProfilePassword.jsx';
import CandidateProfile from'./pages/candidate/CandidateProfile.jsx';
import ResumeBuilder from'./pages/candidate/ResumeBuilder.jsx';
import AdminLayout from'./layouts/AdminLayout.jsx';
import Dashboard from'./pages/admin/Dashboard.jsx';
import Candidates from'./pages/admin/Candidates.jsx';
import CandidateDetail from'./pages/admin/CandidateDetail.jsx';
import Organizations from'./pages/admin/Organizations.jsx';
import Jobs from'./pages/admin/Jobs.jsx';
import JobForm from'./pages/admin/JobForm.jsx';
import Operations from'./pages/admin/Operations.jsx';
import Reports from'./pages/admin/Reports.jsx';
import Settings from'./pages/admin/Settings.jsx';
import TestPhoneNumbers from './pages/admin/TestPhoneNumbers.jsx';
import WebsiteSeo from './pages/admin/WebsiteSeo.jsx';
import Batches from'./pages/admin/Batches.jsx';
import RoleLayout from'./layouts/RoleLayout.jsx';
import EmployerWorkspace from './pages/employer/EmployerWorkspace.jsx';
import EmployerRegistration from './pages/employer/EmployerRegistration.jsx';
import CenterDashboard from'./pages/center/CenterDashboard.jsx';
import TrainingBatches from'./pages/center/TrainingBatches.jsx';
import CenterCandidates from'./pages/center/CenterCandidates.jsx';
import CenterCandidateRegistration from'./pages/center/CenterCandidateRegistration.jsx';
import{TrainingPartnerProfile,AvailabilityPipeline}from'./pages/center/CenterSetupPages.jsx';
import CenterProfile from './pages/center/CenterProfile.jsx';
import CenterWorkspace from './pages/center/CenterWorkspace.jsx';
import CandidateDashboard from'./pages/candidate/CandidateDashboard.jsx';
import RolePage from'./pages/roles/RolePage.jsx';
import Candidate2Layout from'./layouts/Candidate2Layout.jsx';
import Candidate2Interests from'./pages/candidate/Candidate2Interests.jsx';
import Candidate2Opportunities from'./pages/candidate/Candidate2Opportunities.jsx';
import'./center-workspace.css';

const ToastCtx=createContext(()=>{});
export const useToast=()=>useContext(ToastCtx);
function Toasts({children}){const[msg,setMsg]=useState('');const show=m=>{setMsg(m);setTimeout(()=>setMsg(''),2600)};return <ToastCtx.Provider value={show}>{children}{msg&&<div className="toast" role="status">✓ {msg}</div>}</ToastCtx.Provider>}
const roleRoutes={employer:['company','jobs','jobs/new','talent','interviews','joining','history','settings'],center:['jobs','interviews','placements','performance','settings'],candidate:['consent','opportunities','interests','interviews','joining','retention','privacy']};

export default function App(){return <Toasts><Routes>
  <Route path="/jobs" element={<PublicJobs/>}/>
  <Route path="/jobs/:id" element={<SharedJob/>}/>
  <Route path="/how-it-works" element={<HowItWorks/>}/>
  <Route path="/register" element={<Login signup/>}/>
  <Route path="/" element={<Landing/>}/><Route path="/login" element={<Login/>}/><Route path="/admin225" element={<AdminLogin/>}/><Route path="/forgot-password/:role" element={<AccountPassword/>}/><Route path="/reset-password/:token" element={<EmployerPassword/>}/><Route path="/register/employer" element={<RegistrationGate role="employer"><EmployerRegistration/></RegistrationGate>}/><Route path="/register/candidate" element={<RegistrationGate role="candidate"><CandidateRegistration mode="public"/></RegistrationGate>}/><Route path="/register/training-center" element={<RegistrationGate role="center"><TrainingCenterRegistration/></RegistrationGate>}/><Route path="/center/onboarding" element={<CenterOnboarding/>}/>
  <Route path="/backend" element={<AdminLogin backend/>}/><Route path="/backend/workspace" element={<BackendWorkspace/>}/><Route path="/backend/password" element={<BackendWorkspace passwordPage/>}/><Route path="/admin" element={<AdminLayout/>}><Route path="password" element={<ProfilePasswordPage/>}/><Route index element={<Navigate to="dashboard" replace/>}/><Route path="backend-members" element={<BackendMembers/>}/><Route path="dashboard" element={<Dashboard/>}/><Route path="enquiries" element={<WebsiteEnquiries/>}/><Route path="candidates" element={<Candidates/>}/><Route path="candidates/new" element={<CandidateRegistration mode="admin"/>}/><Route path="candidates/notifications" element={<CandidateNotifications/>}/><Route path="candidates/:id" element={<CandidateDetail/>}/><Route path="centers" element={<Organizations type="center"/>}/><Route path="batches" element={<Batches/>}/><Route path="batch-stats" element={<BatchStats admin/>}/><Route path="batches/:id" element={<Batches/>}/><Route path="employers" element={<Organizations type="employer"/>}/><Route path="employers/stats" element={<EmployerStats/>}/><Route path="jobs" element={<Jobs/>}/><Route path="jobs/new" element={<JobForm/>}/><Route path="jobs/:id/edit" element={<JobForm/>}/><Route path="matching" element={<Operations type="matching"/>}/><Route path="crm" element={<Operations type="crm"/>}/><Route path="interviews" element={<Operations type="interviews"/>}/><Route path="joining" element={<Operations type="joining"/>}/><Route path="retention" element={<Operations type="retention"/>}/><Route path="reports" element={<Reports/>}/><Route path="seo" element={<WebsiteSeo/>}/><Route path="settings" element={<Settings/>}/><Route path="test-phone-numbers" element={<TestPhoneNumbers/>}/><Route path="hero-slides" element={<HeroSlides/>}/><Route path="whatsapp" element={<Navigate to="templates" replace/>}/><Route path="whatsapp/:section" element={<WhatsAppManagement/>}/><Route path="data-management" element={<DataManagement/>}/></Route>
  <Route path="/employer" element={<RoleLayout role="employer"/>}><Route path="password" element={<ProfilePasswordPage/>}/><Route index element={<Navigate to="dashboard" replace/>}/><Route path="dashboard" element={<EmployerWorkspace/>}/><Route path="onboarding" element={<Navigate to="/employer/company" replace/>}/><Route path="jobs/:id/candidates" element={<EligibleCandidates/>}/><Route path="jobs/:id/edit" element={<EmployerWorkspace page="jobs/edit"/>}/><Route path="talent/:jobId" element={<EmployerWorkspace page="talent"/>}/>{roleRoutes.employer.map(p=><Route key={p} path={p} element={<EmployerWorkspace page={p}/>}/>)}</Route>
  <Route path="/center" element={<RoleLayout role="center"/>}><Route path="password" element={<ProfilePasswordPage/>}/><Route index element={<Navigate to="dashboard" replace/>}/><Route path="dashboard" element={<CenterDashboard/>}/><Route path="partner" element={<TrainingPartnerProfile/>}/><Route path="profile" element={<CenterProfile/>}/><Route path="pipeline" element={<AvailabilityPipeline/>}/><Route path="batches" element={<TrainingBatches/>}/><Route path="batches/stats" element={<BatchStats/>}/><Route path="candidates" element={<CenterCandidates/>}/><Route path="candidates/new" element={<CenterCandidateRegistration/>}/>{roleRoutes.center.map(p=><Route key={p} path={p} element={<CenterWorkspace page={p}/>}/>)}</Route>
  <Route path="/candidate" element={<RoleLayout role="candidate"/>}><Route index element={<Navigate to="opportunities" replace/>}/><Route path="dashboard" element={<CandidateDashboard/>}/><Route path="profile" element={<CandidateProfile/>}/><Route path="password" element={<Navigate to="../profile#password" replace/>}/><Route path="resume" element={<ResumeBuilder/>}/>{roleRoutes.candidate.map(p=><Route key={p} path={p} element={<RolePage role="candidate" page={p}/>}/>)}</Route>
  <Route path="/candidate2" element={<RoleLayout role="candidate"/>}><Route index element={<Navigate to="interests" replace/>}/><Route path="dashboard" element={<Navigate to="/candidate2/interests" replace/>}/><Route path="profile" element={<CandidateProfile/>}/><Route path="password" element={<Navigate to="../profile#password" replace/>}/><Route path="resume" element={<ResumeBuilder/>}/>{roleRoutes.candidate.map(p=><Route key={p} path={p} element={p==='interests'?<EmploymentJourney page={p}/>:p==='opportunities'?<Candidate2Opportunities/>:<RolePage role="candidate" page={p}/>}/>)}</Route>
  <Route path="*" element={<Navigate to="/"/>}/>
</Routes></Toasts>}

