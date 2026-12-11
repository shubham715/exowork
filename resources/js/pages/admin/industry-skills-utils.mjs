export function splitSkills(text) {
    const skills = new Map();
    for (const entry of text.split(/[,\r\n]+/)) {
        const name = entry.trim().replace(/\s+/g, ' ');
        if (name && !skills.has(name.toLowerCase())) skills.set(name.toLowerCase(), name);
    }
    return [...skills.values()];
}
