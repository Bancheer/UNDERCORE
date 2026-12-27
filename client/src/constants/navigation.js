import {
  Activity,
  BarChart3,
  Bell,
  FileText,
  LayoutGrid,
  Plug,
  Settings,
  Share2,
  Target,
  Users,
} from 'lucide-react';

/** adminOnly hides the link. App.jsx closes the page, and the server closes the data. */
export const NAVIGATION = [
  {
    title: 'Workspace',
    items: [
      { number: '01', label: 'Overview', path: '/', icon: LayoutGrid },
      { number: '02', label: 'Campaigns', path: '/campaigns', icon: Target },
      {
        number: '03',
        label: 'Analytics',
        path: '/analytics',
        icon: BarChart3,
      },
      {
        number: '04',
        label: 'Reports',
        path: '/reports',
        icon: FileText,
      },
    ],
  },
  {
    title: 'Management',
    items: [
      {
        number: '05',
        label: 'Traffic Sources',
        path: '/traffic-sources',
        icon: Share2,
        adminOnly: true,
      },
      {
        number: '06',
        label: 'Integrations',
        path: '/integrations',
        icon: Plug,
        adminOnly: true,
      },
      { number: '07', label: 'Team', path: '/team', icon: Users, adminOnly: true },
      {
        number: '08',
        label: 'Notifications',
        path: '/notifications',
        icon: Bell,
      },
    ],
  },
  {
    title: 'System',
    items: [
      {
        number: '09',
        label: 'Activity Logs',
        path: '/activity-logs',
        icon: Activity,
        adminOnly: true,
      },
      {
        number: '10',
        label: 'Settings',
        path: '/settings',
        icon: Settings,
      },
    ],
  },
];
