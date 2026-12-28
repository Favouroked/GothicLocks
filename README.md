# Fixing the worst part of an otherwise fun game.

From the project directory, start the local UI with uv.

```sh
/Users/favour/.local/bin/uv run --no-cache --no-sync python main.py serve
```

Open [localhost:8000](http://127.0.0.1:8000). Enter the starting plate positions from left to right, separated by commas or spaces. When multiple locks share the same positions, select the one with the matching name and location. The solution groups consecutive moves on the same plate in the same direction. Use **Back** and **Next** to step through individual turns, or select a group to see the lock after those turns.

The preview stacks the plates with P1 at the bottom. Each plate slides under a fixed center pin. The arrow beside the highlighted plate tells you which direction to press on the controller, as do the directions in the solution list.

## Open the UI on another device

Stop the running server with Ctrl+C, then start it with a network bind address.

```sh
/Users/favour/.local/bin/uv run --no-cache --no-sync python main.py serve --host 0.0.0.0
```

On your Mac, find its IP address under **System Settings → Wi-Fi → Details → TCP/IP**. On another device connected to the same network, open that IP with port 8000, for example `http://192.168.1.42:8000`. If the devices cannot connect, check that macOS allows incoming connections for Python and that the Wi-Fi network allows devices to reach each other.

## Regenerate solutions

Regenerate `web/solutions.json` after updating `data/all-locks.json`.

```sh
/Users/favour/.local/bin/uv run --no-cache --no-sync python main.py generate
```

The Python solver uses breadth-first search to find the shortest legal sequence for each lock. The JSON stores plate indices starting at zero and pin directions as `-1` for left and `1` for right. The UI numbers plates from one.
