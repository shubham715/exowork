// Only expected validation and rate-limit responses may supply public error copy.
export function publicAuthError(error, fallback) {
 const status = error.response?.status;
 if (!status) return 'Unable to connect. Check your internet connection and try again.';
 if (status === 419) return 'Your session has expired. Refresh this page and try again.';
 return [422, 429].includes(status) ? error.response?.data?.message || fallback : fallback;
}
export function publicAuthFields(error) {
 return error.response?.status === 422 ? error.response?.data?.errors || {} : {};
}
