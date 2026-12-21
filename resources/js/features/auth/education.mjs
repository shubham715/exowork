export const educationType = qualification => /post\s*graduate/i.test(qualification) ? 'postgraduate' : /graduate/i.test(qualification) ? 'graduate' : /diploma/i.test(qualification) ? 'diploma' : /\biti\b/i.test(qualification) ? 'iti' : /12/.test(qualification) ? 'seniorSchool' : qualification ? 'school' : '';

export function educationFields(qualification) {
    const type = educationType(qualification);
    if (!type) return [];
    const school = ['school', 'seniorSchool'].includes(type);
    const fields = [{key: 'institution', label: school ? 'School name' : type === 'iti' || type === 'diploma' ? 'Institute name' : 'College / university', required: true}];
    if (school) fields.push({key: 'board', label: 'Education board', required: true, options: ['RBSE / BSER (Rajasthan Board)', 'RSOS (Rajasthan State Open School)', 'CBSE', 'ICSE / ISC', 'NIOS', 'Other state board']});
    else fields.push({key: 'course', label: type === 'iti' ? 'Trade' : type === 'diploma' ? 'Diploma course' : 'Degree', required: true, options: type === 'iti' ? ['Electrician', 'Fitter', 'Welder', 'Mechanic', 'COPA', 'Draughtsman'] : type === 'diploma' ? ['Mechanical engineering', 'Electrical engineering', 'Civil engineering', 'Computer engineering', 'Electronics engineering'] : type === 'postgraduate' ? ['MA', 'MSc', 'MCom', 'MBA', 'MCA', 'ME / MTech', 'PGDM'] : ['BA', 'BSc', 'BCom', 'BE / BTech', 'BBA', 'BCA', 'BEd', 'BPharm']});
    if (type === 'iti') fields.push({key: 'board', label: 'Training council', options: ['NCVT', 'SCVT (Rajasthan)']});
    if (type === 'diploma') fields.push({key: 'board', label: 'Technical board', options: ['BTER (Board of Technical Education Rajasthan)']});
    if (type === 'seniorSchool') fields.push({key: 'stream', label: 'Stream', options: ['Science', 'Science - PCM (Physics, Chemistry, Mathematics)', 'Science - PCB (Physics, Chemistry, Biology)', 'Science - PCMB (Physics, Chemistry, Mathematics, Biology)', 'Commerce', 'Commerce with Mathematics', 'Commerce without Mathematics', 'Arts / Humanities', 'Agriculture', 'Fine arts', 'Home science', 'Technical', 'Vocational', 'General']});
    if (['graduate', 'postgraduate', 'diploma'].includes(type)) fields.push({key: 'specialization', label: 'Specialization'});
    fields.push({key: 'completionMonth', label: 'Completion month (or expected)', options: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']});
    fields.push({key: 'completionYear', label: 'Completion year (or expected)', required: true, options: Array.from({length: new Date().getFullYear() + 11 - 1950}, (_, i) => String(new Date().getFullYear() + 10 - i))});
    fields.push({key: 'medium', label: school ? 'School medium' : 'Medium of instruction', options: ['Hindi', 'English', 'Marathi', 'Tamil', 'Telugu', 'Bengali', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu', 'Odia']});
    return fields;
}

export function educationErrors(qualification, education = {}) {
    return Object.fromEntries(educationFields(qualification).filter(field => field.required && !String(education[field.key] || '').trim()).map(field => [`education.${field.key}`, [`${field.label} is required.`]]));
}

export function specializationOptions(course = '') {
    const value = (course ?? '').toUpperCase();
    if (['BBA', 'MBA', 'PGDM'].includes(value)) return ['Finance', 'Marketing', 'Human resources', 'Operations', 'Business analytics'];
    if (['BA', 'MA'].includes(value)) return ['English', 'Hindi', 'Economics', 'History', 'Political science', 'Sociology'];
    if (['BSC', 'MSC'].includes(value)) return ['Computer science', 'Mathematics', 'Physics', 'Chemistry', 'Biology'];
    if (['BCOM', 'MCOM'].includes(value)) return ['Accounting', 'Finance', 'Taxation', 'Commerce'];
    if (['BCA', 'MCA'].includes(value)) return ['Computer applications', 'Software development', 'Data science'];
    if (/BTECH|MTECH|^BE\b|^ME\b/.test(value)) return ['Mechanical engineering', 'Electrical engineering', 'Civil engineering', 'Computer science', 'Electronics engineering'];
    return [];
}
