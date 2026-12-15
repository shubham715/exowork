export const jobLocations = job => [job, ...(job.hiring_locations || [])];

export const formatJobLocation = (place, includeAddress = false) =>
    [...new Set([includeAddress ? place.location : null, place.district, place.state].filter(Boolean))].join(', ');

export const formatJobLocations = (job, includeAddress = false) =>
    [...new Set(jobLocations(job).map(place => formatJobLocation(place, includeAddress)).filter(Boolean))].join(' · ');

const normalizedWords = text => String(text ?? '').toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean);

export function matchesSearchText(text, query) {
    const words = normalizedWords(query);
    if (!words.length) return true;
    const normalized = normalizedWords(text).join(' ');
    return words.every(word => normalized.includes(word));
}

export function matchesJobSearch(job, query, ...fields) {
    return !query.trim() || matchesSearchText([...fields, formatJobLocations(job, true)].join(' '), query);
}

export function matchesLocationSearch(job, query) {
    return !query.trim() || jobLocations(job).some(place => matchesSearchText(formatJobLocation(place, true), query));
}

function filterOptionsForPlace(place) {
    const state = place.state?.trim();
    const district = place.district?.trim();
    const options = [];
    if (state) options.push({ value: `state:${state.toLowerCase()}`, label: `${state} (all districts)`, group: 'States' });
    if (district) options.push({
        value: `district:${JSON.stringify([state?.toLowerCase() || '', district.toLowerCase()])}`,
        label: [district, state].filter(Boolean).join(', '),
        group: 'Cities and districts',
    });
    return options;
}

export function hiringLocationOptions(jobs) {
    const options = new Map();
    for (const job of jobs) {
        for (const place of jobLocations(job)) {
            for (const option of filterOptionsForPlace(place)) {
                if (!options.has(option.value)) options.set(option.value, option);
            }
        }
    }
    return ['Cities and districts', 'States'].map(label => ({
        label,
        options: [...options.values()].filter(option => option.group === label)
            .sort((a, b) => a.label.localeCompare(b.label, 'en-IN')),
    })).filter(group => group.options.length);
}

export function matchesHiringLocations(job, selected) {
    if (!selected.length) return true;
    const values = new Set(selected.map(option => option.value));
    return jobLocations(job).some(place => filterOptionsForPlace(place).some(option => values.has(option.value)));
}
