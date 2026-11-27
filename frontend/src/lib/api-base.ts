const localApiUrl = 'http://localhost:4000/api/v1';
const deployedApiUrl = '/api/v1';

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === 'production' ? deployedApiUrl : localApiUrl)).replace(/\/$/, '');
