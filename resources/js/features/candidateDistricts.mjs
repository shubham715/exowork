function locationKey(name) {
    return String(name ?? '').normalize('NFKC').toLowerCase().trim()
        .replace(/\s+district$/, '').replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

const addressPart = (components, type) => components.find(component => component.types.includes(type));

export function stateForGooglePlace(components, states) {
    if (addressPart(components, 'country')?.shortText?.toUpperCase() !== 'IN') return null;
    const state = locationKey(addressPart(components, 'administrative_area_level_1')?.longText);
    return state ? states.find(name => locationKey(name) === state) ?? null : null;
}

export function districtForGooglePlace(components, districts) {
    const state = stateForGooglePlace(components, districts.map(option => option.state));
    if (!state) return null;

    const inState = districts.filter(option => locationKey(option.state) === locationKey(state));
    for (const type of ['administrative_area_level_3', 'administrative_area_level_2', 'locality']) {
        const district = locationKey(addressPart(components, type)?.longText);
        const match = inState.find(option => locationKey(option.district) === district);
        if (match) return match;
    }
    return null;
}
