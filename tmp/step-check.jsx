import React,{useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import useRegistrationStep from '../resources/js/features/auth/useRegistrationStep.js';
function Preview(){const [step,setStep]=useState(1),ref=useRef();useRegistrationStep(step,ref);return <div className="candidate-register auth-registration"><header className="reg-top">Synthetic navigation fixture</header><section className="reg-form" ref={ref} style={{marginTop:120,scrollMarginTop:88}}><div className="reg-form-head"><h2 tabIndex={-1}>Step {step}</h2></div><div style={{height:1600}}>Step content</div><footer className="reg-footer"><button id="next" onClick={()=>setStep(x=>x+1)}>Continue</button></footer></section></div>}
createRoot(document.getElementById('root')).render(<Preview/>);
setTimeout(()=>{window.scrollTo(0,1400);document.querySelector('#next').click();setTimeout(()=>{document.body.dataset.result=JSON.stringify({step:document.querySelector('h2').textContent,focused:document.activeElement.tagName,cardTop:Math.round(document.querySelector('.reg-form').getBoundingClientRect().top),scroll:window.scrollY})},250)},400);
