import React from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {carryCandidateJobDestination} from '../candidateJobDestination.mjs';

export default function AuthAccountPrompt({role, registering = false}) {
 const {search} = useLocation();
 const label = role === 'employer' ? 'employer' : role === 'candidate' ? 'candidate' : 'training center';
 const destination = registering ? `/login?role=${role}` : `/register/${role === 'center' ? 'training-center' : role}`;
 return <div className="auth-account-prompt">
  <p>{registering ? 'Already have an account?' : 'New to EXOWORK?'}</p>
  <Link className="btn dark block" to={role === 'candidate' ? carryCandidateJobDestination(destination, search) : destination}>{registering ? `Log in as ${label}` : `Create ${role === 'employer' ? 'an' : 'a'} ${label} account`}<ArrowRight size={18}/></Link>
 </div>;
}
