import manifest from './app-manifest.json';
import home from './views/home.json';
import profile from './views/profile.json';
import comingSoon from './views/coming-soon.json';
import calendar from './views/calendar.json';
import data from './views/data.json';
import inboxHistory from './views/secondary/inbox-history.json';
import settings from './views/secondary/settings.json';
import notifications from './views/secondary/notifications.json';
import studyInfo from './views/secondary/study-info.json';

export default {
  ...manifest,
  blueprints: {
    'views/home.json': home,
    'views/profile.json': profile,
    'views/coming-soon.json': comingSoon,
    'views/calendar.json': calendar,
    'views/data.json': data,
    'views/secondary/inbox-history.json': inboxHistory,
    'views/secondary/settings.json': settings,
    'views/secondary/notifications.json': notifications,
    'views/secondary/study-info.json': studyInfo,
  },
};
