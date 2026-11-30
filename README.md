<div align="center">

# ونس · Wanas

**اشرب شاي وروق**

A tiny Egyptian tea seller, عم عبده, who lives on your desktop with his tea cart. He makes your tea, and he carries tea and messages between you and your teammates.

**[Website](https://eslamelezaby1.github.io/wanas/)** · **[Download](#download)** · **[Report a bug](https://github.com/eslamelezaby1/wanas/issues/new?template=bug_report.yml)** · **[Suggest an idea](https://github.com/eslamelezaby1/wanas/issues/new?template=feature_request.yml)**

<br>

<img src="docs/media/demo.gif" width="836" alt="عم عبده makes tea at his cart and serves it, and teammates send messages, on a MacBook desktop">

</div>

## Download

| Your computer | Download |
|---|---|
| Mac with Apple Silicon (M1 and newer) | [wanas-mac-arm64.dmg](https://github.com/eslamelezaby1/wanas/releases/latest/download/wanas-mac-arm64.dmg) |
| Mac with Intel | [wanas-mac-x64.dmg](https://github.com/eslamelezaby1/wanas/releases/latest/download/wanas-mac-x64.dmg) |
| Windows 10 and 11 | [wanas-windows-setup.exe](https://github.com/eslamelezaby1/wanas/releases/latest/download/wanas-windows-setup.exe) |
| Linux | [wanas-linux.AppImage](https://github.com/eslamelezaby1/wanas/releases/latest/download/wanas-linux.AppImage) |

These links always give you the newest version. Every release and its notes are on the **[Releases](https://github.com/eslamelezaby1/wanas/releases)** page.

**Opening it the first time:**
- **Mac:** the app isn't signed with a paid Apple account yet, so macOS blocks it the first time. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**. When it asks to find devices on your local network, click **Allow**, or your teammates won't appear.
- **Windows:** the v0.1.0 installer is unsigned. Windows Smart App Control can block it when it cannot verify the publisher. If this happens, wait for a signed release.
- **Linux:** make the file runnable (`chmod +x wanas-linux.AppImage`), then open it.

The app keeps itself up to date. On Windows and Linux new versions install on their own. On a Mac, عم عبده tells you when there's a new one, and the tea glass icon in the menu bar takes you to it.

## What it does

- **عم عبده makes your tea.** Every so often he asks if you'd like a drink. Click him, pick one of seven, and he stirs it at the cart, pours it, and carries it over to you.
- **Your team is on your screen.** Everyone on the same Wi-Fi with ونس open appears next to you, with no setup. Click one to send them tea or a message, and عم عبده delivers it on their screen.
- **It lives on your desktop.** Your app windows cover it like they cover your desktop files, and clicks on empty space go straight through to your work.
- **Your own character.** Pick male or female, hair, skin tone, clothes, glasses and beard. Teammates see you the way you set yourself up.
- **Messages your way.** Use a ready-made one like "الاجتماع بدأ", or type your own.
- **Small sounds** for when عم عبده offers tea, when someone sends you a drink, and when a message arrives, so you notice even when he's hidden behind your windows.
- **A virtual coworker** you can name, to try everything on your own before your team installs it.
- **It dozes off** when you step away, and greets you when you're back.

## Using it with your team

Everyone installs ونس, and that's it. Everyone who has it open on the same Wi-Fi shows up on each other's screens. Teammates with the app closed look faded and asleep.

**On shared or public Wi-Fi,** like a café or a co-working space, type a **team code** in settings, for example `SSGIT-TEA`. Then you only see, and can only get messages from, people who typed the same code. Everyone else on that network can't see you.

There's no server and no account. The computers talk to each other directly over your local network, and every message is signed, so it can't be changed on the way.

**If teammates don't appear:** check that you're on the same network (not the guest Wi-Fi), nobody is on a VPN, and that either nobody has a team code or everyone has the same one. Some office networks stop devices from seeing each other. If it works on a phone hotspot but not on the office Wi-Fi, ask your IT team to allow local device discovery.

## Privacy

ونس doesn't read what you type or what's on your screen, and doesn't collect anything about you. Tea and messages travel only between your team's computers on your network. The one thing that uses the internet is checking GitHub for a new version of the app.

## For developers

```bash
git clone https://github.com/eslamelezaby1/wanas.git
cd wanas
npm install
npm start
```

You need Node.js 20 or newer. To try the team features alone, run `npm run start:second` in a second terminal, or turn on the virtual coworker from the menu bar icon.

| Command | What it does |
|---|---|
| `npm start` | Builds and runs the app |
| `npm test` | Unit tests, pixel-art fingerprints and website checks |
| `npm run test:e2e` | Opens the real app and uses it like a person would |
| `npm run test:lan` | Copies of the app find each other and trade tea and messages |
| `npm run dist:mac` / `dist:win` / `dist:linux` | Builds an installer |

Built with Electron and TypeScript. Characters are drawn as pixel art by code, so every pose stays consistent and every character can take any colors.

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the code is organized and how the team feature stays secure.
- [docs/ASSETS.md](docs/ASSETS.md) explains how to replace the art with hand-drawn sprites.
- [website/](website) is the landing page.

## Contributing

Bugs and ideas are welcome as **[issues](https://github.com/eslamelezaby1/wanas/issues/new/choose)**: pick "Something isn't working" or "I have an idea", and the form asks for what we need.

Code changes go through pull requests, and every pull request must pass all the tests before it merges. Two commands do the git work for you:

```bash
npm run feature:start -- tea-sounds              # new branch from the latest dev
npm run feature:finish -- -m "Add tea sounds"    # runs the tests, pushes, opens the pull request
```

The pull request merges itself once every check on GitHub passes. Changes then flow from `dev` to `test`, where testers get builds, to `deploy`, which publishes a release that installed copies update to.

Read **[CONTRIBUTING.md](CONTRIBUTING.md)** to get started, and **[docs/WORKFLOW.md](docs/WORKFLOW.md)** for the full flow and every test.
