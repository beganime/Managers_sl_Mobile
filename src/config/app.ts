const managerApiUrl = process.env.EXPO_PUBLIC_MANAGER_API_URL?.trim().replace(/\/+$/, '');

export const APP_CONFIG = {
  appName: 'ManagerSL',
  companyName: "Students Life",
  domain: managerApiUrl || 'https://manager-sl.ru',
  apiBaseUrl: managerApiUrl || 'https://manager-sl.ru',
  apiFallbackBaseUrl: managerApiUrl || 'https://students-life.ru/api1',
  supportEmail: 'begenchyagmurow2008@gmail.com',
};

export const SERVICE_URLS = {
  tasks: 'https://task.manager-sl.ru',
  translate: 'https://translate.manager-sl.ru',
  disk: 'https://disk.manager-sl.ru',
  exams: 'https://exam.stud-life.com',
  managerWeb: 'https://manager-sl.ru',
} as const;

export const STORAGE_KEYS = {
  accessToken: 'access_token',
  refreshToken: 'refresh_token',
  cachedProfile: 'cache_my_profile',
  cachedDashboard: 'cache_dashboard',
  cachedClients: 'cache_clients',
  cachedUniversities: 'cache_universities',
  cachedTasks: 'cache_tasks',
  offlineTasks: 'offline_tasks',
  theme: 'app_theme',
} as const;
