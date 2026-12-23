import React, {useEffect, useRef, useState} from 'react';
import {Bold, Italic, Underline, List, ListOrdered, RemoveFormatting} from 'lucide-react';
import {useTranslation} from '../../i18n/LocaleProvider.jsx';
import {textOps} from '../../components/JobTerms.jsx';
import 'quill/dist/quill.core.css';

const tools = [
    ['bold','Bold',Bold], ['italic','Italic',Italic], ['underline','Underline',Underline],
    ['bullet','Bulleted list',List], ['ordered','Numbered list',ListOrdered], ['clean','Clear formatting',RemoveFormatting],
];

export default function JobRichText({name, label, value, format, placeholder, disabled, onChange, error}) {
    const {t} = useTranslation();
    const host = useRef(null), editor = useRef(null);
    const [marks,setMarks] = useState({});
    const [failed,setFailed] = useState(false);
    const [loaded,setLoaded] = useState(false);
    const latest = useRef();
    latest.current = {value,format,onChange};
    const id = 'job-'+name;
    const limit = name==='description' ? 10000 : 5000;
    useEffect(()=>{
        let cancelled = false;
        const element = host.current;
        import('quill').then(({default:Quill})=>{
            if (cancelled) return;
            const q = new Quill(element.appendChild(document.createElement('div')), {
                formats:['bold','italic','underline','list'], modules:{toolbar:false},
            });
            editor.current = q;
            q.root.id = id;
            q.root.setAttribute('role','textbox');
            q.root.setAttribute('aria-multiline','true');
            q.root.setAttribute('aria-required','true');
            q.setContents(textOps(latest.current.value, latest.current.format),'silent');
            q.on('text-change',()=>latest.current.onChange(q.getText().slice(0,-1),JSON.stringify(q.getContents().ops)));
            q.on('editor-change',()=>{if(q.hasFocus()) setMarks(q.getFormat());});
            setLoaded(true);
        }).catch(()=>{if (!cancelled) setFailed(true);});
        return ()=>{cancelled=true; editor.current=null; element.replaceChildren();};
    },[id]);
    useEffect(()=>{
        const q = editor.current;
        if (!loaded || !q) return;
        q.enable(!disabled);
        q.root.setAttribute('aria-label',label);
        q.root.setAttribute('aria-invalid',String(!!error));
        q.root.dataset.placeholder = placeholder;
        if (q.getText().slice(0,-1)!==value) q.setContents(textOps(value,format),'silent');
    },[loaded,disabled,label,error,placeholder,value,format]);
    const apply = action => {
        const q = editor.current, range = q.getSelection(true);
        if (!range) return;
        const list = ['ordered','bullet'].includes(action);
        if (action==='clean') q.removeFormat(range.index,range.length,'user');
        else q.format(list?'list':action,list ? (marks.list===action ? false : action) : !marks[action],'user');
        setMarks(q.getFormat());
    };
    return <div className="field-label wide job-writing">
        <label onClick={()=>editor.current?.focus()} htmlFor={id}>{label}<em className="employer-required"> *</em></label>
        {!failed && <div className="job-format" role="group" aria-label={label}>
            {tools.map(([action,title,Icon])=><button key={action} type="button" disabled={!loaded||disabled}
                aria-label={t(title)} title={t(title)} aria-pressed={!!marks[action] || marks.list===action}
                onMouseDown={event=>event.preventDefault()} onClick={()=>apply(action)}><Icon size={16}/></button>)}
        </div>}
        <div ref={host}/>
        {failed && <textarea id={id} disabled={disabled} value={value} placeholder={placeholder} onChange={event=>onChange(event.target.value,null)}/>}
        <small>{value.length} / {limit}</small>
        {error && <small className="field-error" role="alert">{t(error[0])}</small>}
    </div>;
}
