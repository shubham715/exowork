export const parseTimestamp=value=>value?new Date(value.replace(' ','T')+(/Z$|[+-]\d{2}:?\d{2}$/.test(value)?'':'Z')):null;
export const upcomingInterviews=(records,now=new Date())=>records.filter(r=>['scheduled','confirmed'].includes(r.status)&&parseTimestamp(r.scheduled_at)>=now).sort((a,b)=>parseTimestamp(a.scheduled_at)-parseTimestamp(b.scheduled_at));
export const screeningAnswers=value=>{try{const rows=typeof value==='string'?JSON.parse(value):value;return Array.isArray(rows)?rows:[];}catch{return [];}};
