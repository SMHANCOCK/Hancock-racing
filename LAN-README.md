# Hancock Racing Co. — LAN test

This is a separate test build of the game; the public solo game is unchanged. It supports two to four human drivers in a local Sunset Raceway match, with the existing car roster, three laps, and no AI. Cars are client-simulated and remote cars are smoothed visual ghosts (no car-to-car collisions). The server coordinates the starting countdown, lobby and result order. It is a casual LAN prototype, not an anti-cheat system.

## Host on a Windows, Mac or Linux computer

1. Install Python 3.9 or newer if Python is not already installed.
2. Download [lan-server.py](https://raw.githubusercontent.com/SMHANCOCK/Hancock-racing/main/lan-server.py) (save the actual file, not the web page).
3. Open a terminal in the folder that contains the download. Run `python lan-server.py` on Windows, or `python3 lan-server.py` on Mac/Linux. On Windows, `py lan-server.py` also works.
4. Allow access on **private/home networks only** if your firewall asks. Keep the terminal running. The server prints local addresses. The first load downloads the game, Three.js and track scenery from the existing public project, so you need an internet connection for initial setup. The files are cached in a .hancock-lan-cache folder.
5. On the host computer, visit http://localhost:8765/. On other devices connected to the same Wi-Fi, open the printed address, for example http://192.168.1.20:8765/. Do not forward the port on your router.
6. Select a car and enter a name, then select **LAN Mode → Host Game → Create Match**. Other players choose **LAN Mode → Join Game**, then select the listed match or enter its code.
7. Everyone chooses Ready. The host starts the match. After all finish, the host can return everyone to the lobby.

If the address fails on another device, check that the server is still running, both devices are on the same non-guest Wi-Fi, and the computer's firewall allows private-network TCP port 8765. Some guest networks block device-to-device access. The static GitHub Pages build shows the same menu and connection instructions but cannot itself run the LAN server.

If an updated game version is released, stop the server, delete the .hancock-lan-cache folder beside the script, and restart it. To stop the server, press Ctrl+C. This prototype is intended only for a trusted local network.
