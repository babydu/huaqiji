export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/record/index',
    'pages/profile/index',
    'pages/login/index',
    'pages/symptom-record/index',
    'pages/health-analysis/index',
    'pages/knowledge/index',
    'pages/knowledge-detail/index',
    'pages/settings/index',
    'pages/theme/index',
    'pages/profile-edit/index',
    'pages/article-admin/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#FBF9FE',
    navigationBarTitleText: '花期记',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    color: '#A79FBC',
    selectedColor: '#8B6EC4',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '首页',
        iconPath: './assets/tabbar/house.png',
        selectedIconPath: './assets/tabbar/house-active.png'
      },
      {
        pagePath: 'pages/record/index',
        text: '记录',
        iconPath: './assets/tabbar/calendar-days.png',
        selectedIconPath: './assets/tabbar/calendar-days-active.png'
      },
      {
        pagePath: 'pages/profile/index',
        text: '我的',
        iconPath: './assets/tabbar/user-round.png',
        selectedIconPath: './assets/tabbar/user-round-active.png'
      }
    ]
  }
})
