
const api = window.axios.create({
  baseURL: '/api',
  headers: {
    Accept: 'application/json',
  },
});

// Attach the logged-in user's token automatically.
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('userToken');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export { api };
