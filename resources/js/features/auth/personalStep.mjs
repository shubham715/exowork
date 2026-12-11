export const isEducationError = key => key === 'qualification' || key.startsWith('education.');
export const personalSectionErrors = (errors, section) => Object.fromEntries(Object.entries(errors).filter(([key]) => isEducationError(key) === (section === 'education')));
export const personalErrorSection = errors => Object.keys(errors).some(key => !isEducationError(key)) ? 'personal' : 'education';
