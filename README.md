<img src="icons/icon-128.png" width="76" alt="听序图标">

# 听序 · MusicSort

在网易云音乐网页上用自然语言整理自己喜欢的音乐。Chrome 扩展读取所选歌单，本机后台调用 Codex 选曲并排序，扩展再创建私密歌单。

> 从我喜欢的音乐中挑出张学友参与演唱的所有歌曲，包含现场版和合唱，保留原顺序。

## 在 Windows 上安装

1. 安装 Chrome、Node.js 24 或更新版本和 Codex CLI，在终端用 `codex login status` 确认已登录。用量面板需要支持 App Server 的 Codex 版本。
2. 在 PowerShell 中打开项目根目录并运行 `.\bridge\install.ps1`。脚本注册当前用户的 Chrome 原生消息主机，只允许当前扩展 ID 连接。
3. 打开 `chrome://extensions/`，开启开发者模式，加载包含 manifest.json 的文件夹。若连接失败，复制扩展 ID，运行 `.\bridge\install.ps1 -ExtensionId 你的扩展ID` 后重新加载。
4. 在 [网易云音乐](https://music.163.com/) 登录，刷新后点击右下角的「听序」。输入提示词，选择来源，生成方案。默认先预览，可选择直接创建。
5. 卸载时移除扩展并运行 `.\bridge\install.ps1 -Remove`。移动项目或更新 Codex 后，如后台启动失败，请重新运行安装脚本。

## 如何理解用量

- 每次生成后显示模型、推理强度、总 Token、输入与输出明细。缓存和推理分别属于输入和输出，不重复累加。
- **本机听序占比**为本次 Token 除以当前 Windows 用户从 2.1 起在本机听序累计记录的 Token，含本次。首次使用为 100%。该值不能代替全机 Codex 用量。
- **账号累计占比**为本次 Token 除以 Codex 返回的账号历史累计 Token。统计可能有延迟。
- **周期额度**按账号接口返回的窗口显示已用百分比。前后读数变化以百分点表示，可能包含同时运行的其他任务。跨周期或无数据时不推算单次消耗。

## 数据边界

扩展只把提示词、歌单名、选曲顺序和歌曲文字信息交给 Codex。网易云登录凭据、账号标识和歌曲 ID 不传给模型。仅在本机 `%LOCALAPPDATA%\MusicSort\usage.sqlite` 保存累计计数。后台通过标准输入输出通信，不监听网络端口。Codex 需要联网并使用账号额度。

插件跳过缺失信息的歌曲，按歌曲 ID 去重。仅创建新的私密歌单。网易云非官方接口可能变更，写入中断时请先核查已创建的歌单。手动整理和「试用.html」无需调用 Codex。

## 测试

```powershell
node bridge/test.cjs
node bridge/ui-test.cjs
node bridge/usage-test.cjs
```

运行 `node bridge/test.cjs --live` 使用模拟曲目调用真实 Codex，消耗额度并计入本机听序累计，不访问网易云。
