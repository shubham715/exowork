import React from 'react';
import {createRoot} from 'react-dom/client';
import RegistrationSelect from '../resources/js/components/RegistrationSelect.jsx';
createRoot(document.getElementById('root')).render(<div className="candidate-register auth-registration"><section className="reg-form" style={{maxWidth:700,margin:'16px auto'}}><div className="reg-fields"><label className="form-label reg-field"><span>Email address</span><input placeholder="name@example.com"/></label><RegistrationSelect name="qualification" label="Highest qualification" value="Diploma" options={['','Diploma','Graduate']} onChange={()=>{}}/></div></section></div>);
setTimeout(()=>{let input=document.querySelector('input'),select=document.querySelector('.reg-select__control');document.body.dataset.sizes=JSON.stringify([input,select].map(el=>({height:el.getBoundingClientRect().height,padding:getComputedStyle(el).padding})));},500);
