import {useTranslation} from '../../../i18n/LocaleProvider.jsx';
import React from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {carryCandidateJobDestination} from '../candidateJobDestination.mjs';

const labels = {
 candidate: ['Log in as a candidate', 'Create a candidate account'],
 employer: ['Log in as an employer', 'Create an employer account'],
 center: ['Log in as a training center', 'Create a training center account'],
};

export default function AuthAccountPrompt({role, registering = false}) {
 const {t} = useTranslation();
 const {search} = useLocation();
 const [loginLabel, accountLabel] = labels[role] ?? labels.center;
 const destination = registering ? `/login?role=${role}` : `/register/${role === 'center' ? 'training-center' : role}`;
 return <div className="auth-account-prompt">
  <p>{registering ? t("Already have an account?") : t("New to EXOWORK?")}</p>
  <Link className="btn dark block" to={role === 'candidate' ? carryCandidateJobDestination(destination, search) : destination}>{t(registering ? loginLabel : accountLabel)}<ArrowRight size={18}/></Link>
 </div>;
}
