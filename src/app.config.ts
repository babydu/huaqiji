export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/record/index',
    'pages/profile/index',
    'pages/symptom-record/index',
    'pages/health-analysis/index',
    'pages/knowledge/index',
    'pages/knowledge-detail/index',
    'pages/settings/index',
    'pages/login/index',
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#FFF8F6',
    navigationBarTitleText: '花期记',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    color: '#9B8A8C',
    selectedColor: '#E8726E',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '首页',
        iconPath: './assets/tabbar/home.png',
        selectedIconPath: './assets/tabbar/home-active.png',
      },
      {
        pagePath: 'pages/record/index',
        text: '记录',
        iconPath: './assets/tabbar/calendar.png',
        selectedIconPath: './assets/tabbar/calendar-active.png',
      },
      {
        pagePath: 'pages/profile/index',
        text: '我的',
        iconPath: './assets/tabbar/circle-user.png',
        selectedIconPath: './assets/tabbar/circle-user-active.png',
      },
    ],
  },
})
