# iPhone 界面组件索引

大部分手机界面由 WebView 里的 React 组件绘制。下表按屏幕上看到的位置排列。共享组件也供其他平台使用；只想调 iPhone 的间距、尺寸或颜色时，可以用根元素上的 `.folia-ios` 限定 CSS。

| 屏幕上看到的部分 | 对应组件 | 样式位置或定位标记 |
| --- | --- | --- |
| 刘海、状态栏、底部手势条周围的留白 | [SafeAreaViewController](App/App/SceneDelegate.swift) 管 WebView 四边和状态栏图标颜色 | [index.css](../src/index.css) 中的 `.folia-ios [data-folia-app-shell]` 管内容安全区，背景可以延伸到系统栏 |
| Bravais 首页的海报墙、空队列时的首页背景 | [BravaisStage](../src/library/suites/bravais/BravaisStage.tsx) | [海报样式](../src/library/suites/bravais/bravaisPoster.css)、[首页样式](../src/library/suites/bravais/bravaisHome.css)。空队列的背景延伸规则在 [index.css](../src/index.css)，搜 `data-home-empty-playback` |
| Bravais 墙上的返回键、右下角工具按钮 | [BravaisStageChrome](../src/library/suites/bravais/BravaisStageChrome.tsx) | 组件里可找到控件及其容器；[wall.css](../src/components/wall/wall.css) 是共享墙面样式 |
| 播放器底栏、展开和收起的播放控件 | [FloatingPlayerControls](../src/components/FloatingPlayerControls.tsx) 组合按钮、标题和进度条 | [bottomDock.css](../src/components/floating-player/bottomDock.css) 管底栏外观；[PlayerBottomBarPositioner](../src/components/floating-player/PlayerBottomBarPositioner.tsx) 管定位 |
| 歌曲进度轨道和拖动区 | [ProgressBar](../src/components/ProgressBar.tsx) | 单条进度条从这里看；进度条在底栏里占多宽，从上面的 FloatingPlayerControls 看 |
| 全屏播放背景和歌词 | [VisualizerBackdrop](../src/components/visualizer/VisualizerBackdrop.tsx) 管背景，[VisualizerRenderer](../src/components/visualizer/VisualizerRenderer.tsx) 挂载歌词样式 | 单个样式找 [visualizer 目录](../src/components/visualizer/) 中的对应子目录；播放背景延伸范围在 [index.css](../src/index.css)，搜 `player-visual-surface` |
| 播放队列面板和歌曲列表 | [UnifiedPanel](../src/components/UnifiedPanel.tsx) 是面板外壳，[QueueTab](../src/components/panelTab/QueueTab.tsx) 是队列内容 | 改面板宽度或位置看外壳；改队列里的内容布局从 QueueTab 看 |
| 搜索框、来源标签和结果行 | [SearchWorkspace](../src/components/app/search/SearchWorkspace.tsx)、[SearchTabs](../src/components/app/search/SearchTabs.tsx)、[SearchResultRow](../src/components/app/search/SearchResultRow.tsx) | [search.css](../src/components/app/search/search.css) |
| 设置页外框、窄屏导航和表单控件 | [SettingsModal](../src/components/modal/SettingsModal.tsx)、[SettingsCompactNav](../src/components/modal/settings/navigation/SettingsCompactNav.tsx) | [kit.css](../src/components/modal/settings/kit/kit.css) 管共享设置控件；iOS 音源模式和地址输入行在 [IosSourceConnection](../src/components/modal/settings/pages/sources/IosSourceConnection.tsx) |
| 平台账号登录窗口 | [LoginWindow](../src/components/login/window/LoginWindow.tsx) | 从该组件定位窗口外框和当前登录步骤 |
