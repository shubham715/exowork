function locationKey(name) {
    return String(name ?? '').normalize('NFKC').toLowerCase().trim()
        .replace(/\s+district$/, '').replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

export function districtForGooglePlace(components, districts) {
    const part = type => components.find(component => component.types.includes(type));
    if (part('country')?.shortText?.toUpperCase() !== 'IN') return null;

    const state = locationKey(part('administrative_area_level_1')?.longText);
    if (!state) return null;

    const inState = districts.filter(option => locationKey(option.state) === state);
    for (const type of ['administrative_area_level_3', 'administrative_area_level_2', 'locality']) {
        const district = locationKey(part(type)?.longText);
        const match = inState.find(option => locationKey(option.district) === district);
        if (match) return match;
    }
    return null;
}
