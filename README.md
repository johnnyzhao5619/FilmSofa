<img src="design/icon.png" width="117" alt="图标：靠背像一格电影胶片的沙发">

# FilmSofa

坐在沙发上，用遥控器播放自己的视频、看自己的照片：U 盘或移动硬盘、家里的 NAS、电脑共享的文件夹。面向 2022 年起的三星电视。

![首页：继续观看和我的设备](docs/store/screenshot-1-home.jpg)

**现在的状态：** 0.1.14 正在准备提交三星商店，还没有上架。在一台 2026 年系统（Tizen 10）的真电视上陆续试过：自动查找设备，播放 NAS、共享文件夹和 U 盘里的视频，NAS 照片和电子相框，私密文件夹、播放单、儿童模式和英文语音朗读。U 盘里的字幕和照片还没有在真电视上试；更早的电视只在电脑上用 2022 到 2024 年电视的浏览器版本测过界面。进度和未核实的事项见[方案](docs/PLAN.md)。

- 插上 U 盘自动出现；第一次打开自动查找家里的 NAS 和电脑，需要密码时才问。
- “继续观看”按一下接着看，自动播放下一集，可以随机播放。
- 内嵌字幕和旁边的 SRT、ASS 字幕文件，大小和早晚可调；可以换音轨、调倍速。
- 浏览照片，或者把电视当电子相框：选好文件夹、顺序、内容和间隔，全部放过才重复。支持 JPEG、PNG、GIF、WebP、BMP；iPhone 的 HEIC 和 AVIF 要看电视能不能解码，不能就自动跳过。
- 照片、视频、电影各记住一份勾选好的文件夹，随机或按顺序连续放。
- 私密文件夹：不出现在列表、随机播放和相框里，输入四位密码才能打开，观看记录也单独存放。密码只管 FilmSofa，别的应用仍能看到这些文件。
- 播放单：起个名字，加几个文件夹或视频，它就是首页上的一张卡片，按一下开始。首页的卡片可以隐藏和换位置。
- 设备没连上时首页会标出来，一键开始会先放别的；放到一半断开会自己重连，从原处接着放。
- 儿童模式：专门给孩子的界面，大图卡片，不识字也能选；只能看家长勾选的视频，可以限定每次看多久，用真的钟面告诉孩子看到几点；家长设置和退出要密码。
- “继续观看”可以逐条移除，也可以全部清除。
- 简体中文、英文、西班牙文、法文、日文、韩文，跟随电视。
- 第一个月没有广告，设置里看得到还剩几天。之后所有功能照样免费，打算加少量广告，也可以付一次永久去掉；儿童模式永远没有广告。现在的版本还没有广告，也不能付款。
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

代码在 `src/`：`app` 是页面，`platform` 是电视和网络，`media` 是播放、共享协议、字幕和声音，`contracts` 是地址和数据的检查，`ui` 是焦点、按键和文字。界面文字全部在 `src/ui/words*.ts`：中文和英文在 `words.ts`，其他语言各一个文件。

## English

FilmSofa plays your own videos and shows your photos, also as a photo frame, on a Samsung TV (2022 and later) with just the remote: from a USB drive, a home NAS, or a folder shared by a computer. It speaks English, Simplified Chinese, Spanish, French, Japanese and Korean.

Version 0.1.14 is being prepared for the Samsung store and is not in it yet. Tried so far on one real TV (Tizen 10, the system of 2026): finding devices, videos from a NAS, a shared folder and a USB drive, photos from a NAS and the photo frame, private folders, playlists, kids mode, and Voice Guide in English. Subtitles and photos on a USB drive are still untested on a TV; for older TVs only the interface was tested, on a computer, in the browser versions of 2022 to 2024. See the [store texts](docs/store/listing.md) and the [privacy policy](PRIVACY.md).

## 许可

原创代码使用 [MIT 许可证](LICENSE)，第三方组件见[说明](THIRD_PARTY_NOTICES.md)。FilmSofa 是独立的开源项目，与 Samsung、VideoLAN（VLC）没有关联，也不提供任何影片。
