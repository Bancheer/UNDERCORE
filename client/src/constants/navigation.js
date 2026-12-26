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

/** plannedPhase: the page is not built yet, see ROADMAP.md. */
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
        plannedPhase: 5,
      },
      {
        number: '04',
        label: 'Reports',
        path: '/reports',
        icon: FileText,
        plannedPhase: 5,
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
        plannedPhase: 5,
      },
      {
        number: '06',
        label: 'Integrations',
        path: '/integrations',
        icon: Plug,
        plannedPhase: 6,
      },
      { number: '07', label: 'Team', path: '/team', icon: Users, plannedPhase: 8 },
      {
        number: '08',
        label: 'Notifications',
        path: '/notifications',
        icon: Bell,
        plannedPhase: 7,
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
        plannedPhase: 8,
      },
      {
        number: '10',
        label: 'Settings',
        path: '/settings',
        icon: Settings,
        plannedPhase: 8,
      },
    ],
  },
];
