<img src="design/icon.png" width="117" alt="图标：靠背像一格电影胶片的沙发">

# FilmSofa

坐在沙发上，用遥控器播放自己的视频：U 盘或移动硬盘、家里的 NAS、电脑共享的文件夹。面向三星电视（2021 年起）。

![首页：继续观看和我的设备](docs/store/screenshot-1-home.jpg)

**现在的状态：** 应用已写完，在电脑上用模拟的电视测试通过；在一台真电视上试过打开、自动查找、播放 NAS 和 U 盘里的视频；U 盘字幕还没有试，也没有上架。进度和未核实的事项见[方案](docs/PLAN.md)。

- 插上 U 盘自动出现；第一次打开自动查找家里的 NAS 和电脑，需要密码时才问。
- “继续观看”按一下接着看，自动播放下一集，可以随机播放。
- 内嵌字幕和旁边的 SRT、ASS 字幕文件，大小和早晚可调；可以换音轨、调倍速。
- 简体中文和英文，跟随电视。
- 只读取文件，不改动；不收集数据，见[隐私政策](PRIVACY.md)。

## 自己构建

需要 Node.js 22 以上和 Python 3。

```bash
npm install
npm run check
npm test
npm run test:ui
npm run package
```

`npm run test:ui` 第一次用之前，要先运行 `npx playwright install chromium`。最后一步在 `dist/` 里生成没有签名的 `.wgt`，用自己的三星证书签名后才能装到电视上。

代码在 `src/`：`app` 是页面，`platform` 是电视和网络，`media` 是播放、共享协议、字幕和声音，`contracts` 是地址和数据的检查，`ui` 是焦点、按键和文字。界面文字全部在 `src/ui/words.ts`。

## English

FilmSofa plays your own videos on a Samsung TV (2021 and later) with just the remote: from a USB drive, a home NAS, or a folder shared by a computer. The app is written and passes its tests on a simulated TV; on one real TV it has started, found a NAS and played from it and from a USB drive, while subtitles on a drive are still untested; it is not in the store. See the [store texts](docs/store/README.md) and the [privacy policy](PRIVACY.md).

## 许可

原创代码使用 [MIT 许可证](LICENSE)，第三方组件见[说明](THIRD_PARTY_NOTICES.md)。FilmSofa 是独立的开源项目，与 Samsung、VideoLAN（VLC）没有关联，也不提供任何影片。
