import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import GenderOptions from '../resources/js/components/GenderOptions.jsx';
function Preview(){const [value,setValue]=useState('Female');return <div className="candidate-register auth-registration"><section className="reg-form" style={{maxWidth:700,margin:'16px auto'}}><div className="reg-fields"><GenderOptions value={value} onChange={setValue}/><label className="form-label reg-field"><span>Email address</span><input placeholder="name@example.com"/></label></div></section></div>}
createRoot(document.getElementById('root')).render(<Preview/>);
setTimeout(()=>{const male=document.querySelector('input[value=Male]');male.click();setTimeout(()=>{document.body.dataset.check=document.querySelector('input[value=Male]').checked?'Male selection works':'failed';},100)},500);
