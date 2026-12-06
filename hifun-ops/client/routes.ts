import databaseExplorerRoutes from './pages/settings/database-explorer/routes.js';
import { Boxes, Home } from 'lucide-react';
import personalSettingsRoutes from './pages/me/routes.js';
import workflowSettingsRoutes from './pages/settings/workflows/routes.js';
import settingsShellRoutes from './pages/settings/shell-routes.js';
import {
  defineAppRoutes,
  type AppClientRouteContribution,
} from '@nocobase/app-client/plugins';

const appRoutes: AppClientRouteContribution = defineAppRoutes([
  {
    auth: 'required',
    authz: { resource: { type: 'page', id: 'harvest' }, action: 'access' },
    componentLoader: () => import('./pages/harvest/index.js'),
    name: 'harvest',

    path: '/harvest',
  },
  {
    // Every signed-in user reaches the landing page. `authz: 'skip'` takes it out of page authorization entirely, so
    // no permission change can leave a user signed in with nowhere to land.
    authz: 'skip',
    auth: 'required',
    componentLoader: () => import('./pages/home/index.js'),
    name: 'home',
    navigation: { title: 'navigation.home', icon: Home },
    path: '/',
  },
  {name:'sales',path:'/sales',navigation:{title:'销售管理',icon:Boxes},children:[
    {name:'ops-orders',path:'orders',auth:'required',authz:{resource:{type:'page',id:'ops-orders'},action:'access'},navigation:{title:'订单记录'},componentLoader:()=>import('./pages/harvest/index.js')},
    {name:'ops-allocate',path:'allocate',auth:'required',authz:{resource:{type:'page',id:'ops-allocate'},action:'access'},componentLoader:()=>import('./pages/harvest/index.js')},
]},
  {name:'workshop',path:'/workshop',navigation:{title:'车间管理',icon:Boxes},children:[
    {name:'ops-confirm',path:'confirm',auth:'required',authz:{resource:{type:'page',id:'ops-confirm'},action:'access'},navigation:{title:'清点入库'},componentLoader:()=>import('./pages/harvest/index.js')},
    {name:'ops-queue',path:'queue',auth:'required',authz:{resource:{type:'page',id:'ops-queue'},action:'access'},navigation:{title:'车间订单'},componentLoader:()=>import('./pages/harvest/index.js')},
]},
  {name:'purchase',path:'/purchase',navigation:{title:'采购收货',icon:Boxes},children:[
    {name:'ops-receive',path:'receive',auth:'required',authz:{resource:{type:'page',id:'ops-receive'},action:'access'},componentLoader:()=>import('./pages/harvest/index.js')},
    {name:'ops-receipts',path:'receipts',auth:'required',authz:{resource:{type:'page',id:'ops-receipts'},action:'access'},navigation:{title:'收果记录'},componentLoader:()=>import('./pages/harvest/index.js')},
]},
  {name:'inventory',path:'/inventory',navigation:{title:'库存管理',icon:Boxes},children:[
    {name:'ops-stock',path:'stock',auth:'required',authz:{resource:{type:'page',id:'ops-stock'},action:'access'},navigation:{title:'原料库存'},componentLoader:()=>import('./pages/harvest/index.js')},
]},
  {name:'reference',path:'/reference',navigation:{title:'基础信息',icon:Boxes},children:[
    {name:'ops-customer',path:'customer',auth:'required',authz:{resource:{type:'page',id:'ops-customer'},action:'access'},navigation:{title:'销售客户'},componentLoader:()=>import('./pages/harvest/index.js')},
    {name:'ops-grower',path:'grower',auth:'required',authz:{resource:{type:'page',id:'ops-grower'},action:'access'},navigation:{title:'交果主体'},componentLoader:()=>import('./pages/harvest/index.js')},
    {name:'ops-variety',path:'variety',auth:'required',authz:{resource:{type:'page',id:'ops-variety'},action:'access'},navigation:{title:'品种'},componentLoader:()=>import('./pages/harvest/index.js')},
    {name:'ops-category',path:'category',auth:'required',authz:{resource:{type:'page',id:'ops-category'},action:'access'},navigation:{title:'包材分类'},componentLoader:()=>import('./pages/harvest/index.js')},
    {name:'ops-pack',path:'pack',auth:'required',authz:{resource:{type:'page',id:'ops-pack'},action:'access'},navigation:{title:'包材档案'},componentLoader:()=>import('./pages/harvest/index.js')},
]},
  {
    auth: 'guest',
    authz: 'skip',
    componentLoader: () => import('./pages/auth/login.js'),
    name: 'login',
    path: '/login',
  },
  {
    auth: 'guest',
    authz: 'skip',
    componentLoader: () => import('./pages/auth/register.js'),
    name: 'register',
    path: '/register',
  },
  {
    auth: 'guest',
    authz: 'skip',
    componentLoader: () => import('./pages/auth/forgot-password.js'),
    name: 'forgot-password',
    path: '/forgot-password',
  },
  {
    auth: 'guest',
    authz: 'skip',
    componentLoader: () => import('./pages/auth/reset-password.js'),
    name: 'reset-password',
    path: '/reset-password',
  },
  {
    // Where a command line's sign-in sends the person to approve it (`pages/auth/device.tsx`). Optional rather than
    // required so it renders outside the shell, like the sign-in pages; the page sends a guest to sign in and back.
    auth: 'optional',
    authz: 'skip',
    componentLoader: () => import('./pages/auth/device.js'),
    name: 'device',
    path: '/device',
  },
]);

// The System settings shell shows only the modules a viewer may open. The Users and Authorization plugins contribute
// their modules to the same shell as Workflow management and Database Explorer, and `@nocobase/app-plugin-notification`
// adds Messages › Notifications.
export function createApplicationRoutes(): readonly AppClientRouteContribution[] {
  return [
    appRoutes,
    settingsShellRoutes,
    personalSettingsRoutes,
    workflowSettingsRoutes,
    databaseExplorerRoutes,
  ];
}

const routes: readonly AppClientRouteContribution[] = createApplicationRoutes();

export default routes;
