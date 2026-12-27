# FilmSofa 实施方案

2026-12-27。状态：待确认，还没有写应用代码。标“未核实”的内容，动手前要先证实。

## 1. 要做成什么

> 插上 U 盘，或者电视和 NAS 在同一个网络，打开 FilmSofa，选一部片子就能看。不用懂任何技术词。

目标用户是坐在沙发上、只会用方向键和确认键的人。上架三星电视应用商店，能在电视上搜到并安装。

## 2. 用户会遇到什么，我们怎么做

| 用户的处境 | 现在的麻烦 | FilmSofa 的做法 |
| --- | --- | --- |
| 插上了存片子的 U 盘 | 要到“信号源”里去找 | 首页自动出现这个 U 盘，插上就有，拔掉就消失 |
| 片子在 NAS 或电脑里 | DLNA、SMB、IP 地址都看不懂 | 第一次打开自动查找，只显示设备名字；技术词不出现在界面上 |
| 需要密码 | 用遥控器打字很累 | 真的需要时才问，输入一次就加密记住 |
| 昨天看到一半 | 忘了在哪个文件夹、看到哪里 | 首页第一排就是“继续观看”，按一下接着看 |
| 追剧 | 每集都要退出来再选 | 自动播放下一集，字幕、音轨和倍速沿用上一集 |
| 外语片 | 不知道哪条字幕是中文 | 按电视的语言自动选字幕，不对再换 |
| 放不出来 | 只看到一个错误代码 | 说清原因和下一步，例如“电视不支持这部片子的声音，请换一条音轨” |

**怎样算简单**（每次发布前照着检查）：

1. 插上 U 盘后，从首页到开始播放，确认键最多按 3 次，不用打字。
2. “继续观看”只按 1 次。
3. 没用过的人，不看说明、不问人，5 分钟内能播出第一部片子。至少找 3 个人试。
4. 界面上没有 DLNA、SMB、IP、编码等词；手动输入地址只放在“找不到设备？”里面。
5. 任何页面按返回键都回到上一步，焦点回到原来的位置。

## 3. 页面

```text
首页
┌──────────────────────────────────────────────┐
│ 继续观看   [片子 A ▬▬▬──] [片子 B ▬─────]      │
│ 我的设备   [U 盘] [客厅 NAS] [书房电脑] [＋添加] │
│                                       设置    │
└──────────────────────────────────────────────┘
      选设备 → 文件夹和视频（封面、时长、看到哪里）→ 播放
```

- **第一次打开**：直接显示“正在找家里的视频…”，找到就列出来。什么都没找到时只给两个办法：插上 U 盘；打开 NAS 或电脑的共享（附图示）。
- **播放器**：进度条，加上 上一个、播放/暂停、下一个、字幕、声音、设置。倍速、画面比例、字幕大小和字幕偏移都在“设置”里。
- **设置**：语言、续播方式、清除记录、管理设备、关于。只有这五项。
- **语言**：英文和简体中文，跟随电视。

## 4. 做哪些功能

| 第一个上架版 | 以后再做 | 不做 |
| --- | --- | --- |
| U 盘和移动硬盘（新写） | 在线查找字幕，改用有正式接口的字幕库 | 哔哩哔哩的任何功能 |
| NAS 媒体服务、NAS 和电脑的共享文件夹 | | 影片库、海报抓取、账号 |
| 继续观看、自动下一集、播放列表、随机播放 | 音画同步调整 | 图片和音乐浏览 |
| 音轨、字幕（SRT、ASS、图形）、字幕偏移、DTS 声音转换（只用核心部分，见第 6 节） | FTP、NFS、WebDAV | 下载、投屏、广告 |
| 0.5×–2× 倍速、画面比例 | 更多语言 | |

功能参照 VLC 电视版，但名字、图标和界面都是自己的，也不使用它的代码。

## 5. 上架三星商店的条件

| 官方要求 | 对我们的影响 |
| --- | --- |
| 普通卖家只能在**美国**发布；其他国家要先和三星签线下合同，再成为合作卖家 [1][2] | 先以美国为目标。其他国家的电视搜不到，直到签下合同 |
| 个人账号不需要公司注册号 [3] | 可以用个人身份注册，由账号所有者本人操作 |
| 首页按返回键要弹出退出确认，选“是”才退出 [4] | BiliSofa 的退出方式不能照搬，要新做 |
| 断网时必须提示；启动不超过 10 秒；支持多任务；播放时不出现屏保 [5][6] | 列入每次的检查项 |
| 在美国上架要符合 FCC 的无障碍要求；官方清单里有语音朗读 [7] | 每个按钮都要能被朗读，从第一天就按这个写 |
| 要交 4 张截图、多种尺寸的图标、界面说明文档；用到外接设备要注明 [3][5] | 图标已有矢量原稿，其余在上架阶段准备 |
| 收集个人信息就要有英文隐私政策 [3][8] | 不收集数据，但仍会写一份，说明密码和记录只留在电视里 |
| 三星官方规格写明 2024–2026 年电视不支持 DTS 声音 [9] | 由应用转换；转换不了的要清楚告诉用户换音轨 |

据媒体报道，新应用已不能给 2020 年及更早的电视上架 [10]，三星官方页面没有查到同样的说法。所以目标定为 2021 年起（Tizen 6.0 以上）的电视。审核要多久，官方没有写明。

## 6. 主要风险

| 风险 | 处理 |
| --- | --- |
| **U 盘能否直接播放：未核实。** 官方资料只写了怎样列出文件，没写怎样把 U 盘文件交给播放器；两页文档要求的权限名也不同 | 第 1 步先在真电视上试通，再写别的。不通就改为经应用内部转发，和现在播放网络共享的办法一样 |
| **旧电视：未核实。** 现有代码只在 Tizen 10 上实测过，旧电视的浏览器内核老很多 | 按最低版本构建；没有旧电视时用三星的远程测试服务。测不过就提高最低年份 |
| **DTS 专利**：1990 年代的核心编码，查到的四项美国专利显示 2016 年到期 [12]；后来的无损和扩展部分仍有专利没到期 [13] | 只解码核心声音，扩展数据在送进解码器之前就切掉，用测试守着；转成 AC-3，它的专利据维基百科已于 2017 年到期。用开源的 FFmpeg（LGPL），上架前换成只含核心的构建，并公开源码和构建方法。不使用 DTS 标志。以上是查询结果，不是法律意见；其他国家没有查 |
| 现在用的在线字幕接口没有公开的使用许可 | 首个上架版不带 |
| **名字**：原名 PlaySofa 和苹果商店里的 SofaPlay 太接近，后者同样是把视频放到电视上看 [11] | 已改名 FilmSofa。GitHub 和苹果商店的搜索里没有同名项目；商标还没有查，上架前要查 |
| 审核人员家里没有 NAS | 准备一个装着自制短片的 U 盘测试说明，并录一段操作视频 |

## 7. 怎么建

选 **独立仓库，只把播放代码搬过来**。考虑过的另外两种：

- 从 BiliSofa 分支再关掉哔哩哔哩：最快，但会带着大量无关代码、权限和历史上架，不合适。
- 两个应用共用一套公共库：以后改一处两边都生效，但现在就要改动已经稳定的 BiliSofa。等两边真的反复改同一段代码时再做。

代价是修同一个播放问题时要改两处。

| 部分 | 来源 |
| --- | --- |
| 网络共享、媒体服务、字幕解析、续播记录、随机播放 | 从 BiliSofa 搬，约 4,500 行里的大部分，连同测试 |
| 播放器、焦点和返回键 | 搬过来，去掉账号、弹幕、投屏 |
| U 盘读取、首页、第一次打开、退出确认、英文界面 | 新写 |
| 权限 | 只要网络、遥控器按键、读 U 盘；不要机型信息，不要写 U 盘 |

密码仍加密存在电视里，网络只访问家里的地址，U 盘和 NAS 一律只读。

## 8. 步骤

每一步都有能看见的结果，过了才做下一步。

| 步 | 做什么 | 怎样算完成 |
| --- | --- | --- |
| 1 | 在真电视上试通 U 盘：列出、播放、快进、读字幕、播放中拔掉 | 五项都有实测结论，权限名确定 |
| 2 | 搬播放代码，去掉哔哩哔哩，建立构建和测试 | 能打包；搬来的测试通过；全仓搜不到哔哩哔哩的代码和地址 |
| 3 | 首页、第一次打开、U 盘、退出确认 | 第 2 节第 1、2、4、5 条通过 |
| 4 | 英文界面、朗读、断网和多任务 | 第 5 节的要求逐条通过 |
| 5 | 旧电视测试，请 3 位没用过的人试用 | 最低支持年份确定；第 2 节第 3 条通过 |
| 6 | 上架材料：截图、说明、隐私政策、审核用的 U 盘说明 | 材料齐全，由账号所有者提交 |

需要账号所有者本人做的：注册三星卖家账号、同意条款、最后提交；想在美国以外上架时，联系三星签合同。

## 资料

1. [成为卖家](https://developer.samsung.com/tv-seller-office/guides/membership/becoming-seller-office-member.html)
2. [成为合作卖家](https://developer.samsung.com/tv-seller-office/guides/membership/becoming-partner.html)
3. [填写应用信息](https://developer.samsung.com/tv-seller-office/guides/applications/entering-application-information.html)
4. [退出应用](https://developer.samsung.com/smarttv/develop/guides/fundamentals/terminating-applications.html)
5. [上架检查清单](https://developer.samsung.com/tv-seller-office/checklists-for-distribution/launch-checklist.html)
6. [必备功能](https://developer.samsung.com/smarttv/develop/development-checklist/mandatory-features.html)
7. [无障碍](https://developer.samsung.com/smarttv/develop/guides/fundamentals/accessibility.html)
8. [应用注册问答](https://developer.samsung.com/tv-seller-office/faq/application-registration.html)
9. [2026 年电视视频规格](https://developer.samsung.com/smarttv/develop/specifications/media-specifications/2026-tv-video-specifications.html)（2024、2025 年同样注明）
10. [SamMobile：Jellyfin 上架三星电视](https://www.sammobile.com/news/jellyfin-app-samsung-tv-launched-plex-alternative/)
11. [SofaPlay](https://apps.apple.com/us/app/sofaplay/id684463024)
12. [US5956674](https://patents.google.com/patent/US5956674A/en)、[US5974380](https://patents.google.com/patent/US5974380A/en)、[US5978762](https://patents.google.com/patent/US5978762A/en)、[US6487535](https://patents.google.com/patent/US6487535B1/en)
13. [US8374858](https://patents.google.com/patent/US8374858B2/en)，显示 2030 年到期

U 盘相关：[处理 USB 存储](https://developer.samsung.com/smarttv/develop/guides/data-handling/handling-usb-storages.html)、[Filesystem API](https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/filesystem-api.html)、[AVPlay API](https://developer.samsung.com/smarttv/develop/api-references/samsung-product-api-references/avplay-api.html)。
