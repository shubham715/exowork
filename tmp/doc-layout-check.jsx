import React from 'react';
import {createRoot} from 'react-dom/client';
import DocumentUpload from '../resources/js/components/DocumentUpload.jsx';
createRoot(document.getElementById('root')).render(<div className="candidate-register auth-registration"><section className="reg-form" style={{maxWidth:1100,margin:'24px auto'}}><div className="reg-fields"><div className="reg-document-grid wide">{[['resume','Resume','Upload resume','.pdf,.doc,.docx','PDF, DOC or DOCX | Up to 5 MB'],['certificate','Qualification / training certificate','Upload certificate','.pdf,.jpg,.jpeg,.png','PDF, JPG or PNG | Up to 5 MB']].map(([name,label,action,accept,hint])=><DocumentUpload key={name} {...{name,label,action,accept,hint}} onChange={()=>{}} onError={()=>{}}/>)}</div></div></section></div>);
