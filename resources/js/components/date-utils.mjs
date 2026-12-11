// Date-only values stay in local time: UTC conversion can change the chosen day.
export function parseDateValue(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function dateValue(date) {
    if (!date || Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function yearsAgo(years, today = new Date()) {
    const year = today.getFullYear() - years;
    const day = Math.min(today.getDate(), new Date(year, today.getMonth() + 1, 0).getDate());
    return new Date(year, today.getMonth(), day);
}

export function birthDateRange(today = new Date()) {
    const min = yearsAgo(81, today);
    min.setDate(min.getDate() + 1);
    return {min, max: yearsAgo(15, today), initial: yearsAgo(18, today)};
}
