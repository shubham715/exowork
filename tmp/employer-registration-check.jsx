import React from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import axios from 'axios';
import EmployerRegistration from '../resources/js/pages/employer/EmployerRegistration.jsx';
axios.defaults.adapter=async config=>({data:config.url.includes('/states/')?{districts:[{id:1,name:'Jaipur'}]}:{states:[{id:1,name:'Rajasthan',slug:'rajasthan'}],industries:[]},status:200,statusText:'OK',headers:{},config});
createRoot(document.getElementById('root')).render(<MemoryRouter><EmployerRegistration verifiedPhone="9876500193" verificationToken="synthetic-proof"/></MemoryRouter>);
window.fixtureRead=()=>({heading:document.querySelector('.reg-form-head h2')?.textContent,overflow:document.documentElement.scrollWidth>innerWidth,banner:!!document.querySelector('.verified-number'),inputHeight:document.querySelector('.employer-fields input')?.getBoundingClientRect().height,labelWeight:getComputedStyle(document.querySelector('.field-label')).fontWeight});
