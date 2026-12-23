import {useTranslation} from '../../../i18n/LocaleProvider.jsx';
import React from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {carryCandidateJobDestination} from '../candidateJobDestination.mjs';

const labels = {
 candidate: 'Create a candidate account',
 employer: 'Create an employer account',
 center: 'Create a training center account',
};

export default function AuthAccountPrompt({role}) {
 const {t} = useTranslation();
 const {search} = useLocation();
 const accountLabel = labels[role] ?? labels.center;
 const destination = `/register/${role === 'center' ? 'training-center' : role}`;
 return <div className="auth-account-prompt">
  <p>{t("New to EXOWORK?")}</p>
  <Link className="btn dark block" to={role === 'candidate' ? carryCandidateJobDestination(destination, search) : destination}>{t(accountLabel)}<ArrowRight size={18}/></Link>
 </div>;
}
