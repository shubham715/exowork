// Copy file bytes away from the browser's transient picker-backed file handle.
export async function snapshotFile(file) {
    const bytes = await file.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength !== file.size) throw new Error('This file could not be read. Please choose it again.');
    return new File([bytes], file.name || 'attachment', {type: file.type, lastModified: file.lastModified || Date.now()});
}
export async function packFiles(files) {
    const entries = await Promise.all(Object.entries(files).map(async ([key,file]) => {
        if (!file) return [key,null];
        const copy=await snapshotFile(file);
        return [key,{blob:new Blob([copy],{type:copy.type}),name:copy.name,type:copy.type,lastModified:copy.lastModified}];
    }));
    return Object.fromEntries(entries);
}
export async function unpackFiles(files={}) {
    const entries=await Promise.all(Object.entries(files).map(async ([key,value])=>{
        if(!value)return [key,null];
        try {
            const file=value.blob instanceof Blob?new File([value.blob],value.name,{type:value.type,lastModified:value.lastModified}):value;
            return [key,await snapshotFile(file)];
        } catch {return [key,null];}
    }));
    return Object.fromEntries(entries);
}
