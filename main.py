import argparse
import json
from collections import deque
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import NamedTemporaryFile


ROOT = Path(__file__).resolve().parent
LOCKS = ROOT / "data" / "all-locks.json"
SOLUTIONS = ROOT / "web" / "solutions.json"


def solve(start: list[int], matrix: list[list[int]]) -> list[dict[str, int]] | None:
    """Return a shortest legal sequence that moves every plate to zero."""
    if any(not -3 <= position <= 3 for position in start):
        return None
    if not any(start):
        return []

    # Each base-seven digit represents one plate position, shifted by +3.
    weights = [7**plate for plate in range(len(start))]
    initial = sum((position + 3) * weight for position, weight in zip(start, weights))
    goal = 3 * sum(weights)
    moves = []
    for plate in range(len(start)):
        for direction in (1, -1):
            changes = tuple(
                (weight, change)
                for row, weight in enumerate(weights)
                if (change := direction * (1 if row == plate else matrix[row][plate]))
            )
            offset = sum(weight * change for weight, change in changes)
            moves.append((plate, direction, changes, offset))

    pending = deque([initial])
    parents = {initial: None}
    while pending:
        state = pending.popleft()
        for plate, direction, changes, offset in moves:
            next_state = state + offset
            if next_state in parents:
                continue
            for weight, change in changes:
                if not 0 <= state // weight % 7 + change <= 6:
                    break
            else:
                parents[next_state] = (state, plate, direction)
                if next_state == goal:
                    solution = []
                    while (step := parents[next_state]) is not None:
                        next_state, plate, direction = step
                        solution.append({"plate": plate, "dir": direction})
                    return list(reversed(solution))
                pending.append(next_state)
    return None


def generate() -> None:
    source = json.loads(LOCKS.read_text(encoding="utf-8"))
    entries = [
        {**lock, "solution": solve(lock["positions"], lock["matrix"])}
        for lock in source["entries"]
    ]
    with NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=SOLUTIONS.parent, delete=False
    ) as output:
        temporary_path = Path(output.name)
        try:
            json.dump({**source, "entries": entries}, output, separators=(",", ":"))
            output.write("\n")
            output.close()
            temporary_path.replace(SOLUTIONS)
        finally:
            temporary_path.unlink(missing_ok=True)

    solved = sum(lock["solution"] is not None for lock in entries)
    print(f"Generated solutions for {solved} of {len(entries)} locks in {SOLUTIONS.relative_to(ROOT)}.")


def main(argv: list[str] | None = None, *, default_host: str = "127.0.0.1") -> None:
    parser = argparse.ArgumentParser(description="Generate and browse Gothic Remake lock solutions.")
    commands = parser.add_subparsers(dest="command")
    commands.add_parser("generate", help="Rebuild the solution catalog from data/all-locks.json.")
    serve = commands.add_parser("serve", help="Serve the catalog over HTTP.")
    serve.add_argument("--host", default=default_host, help="Bind address (default: %(default)s).")
    serve.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)

    if args.command == "serve":
        if not SOLUTIONS.exists() or SOLUTIONS.stat().st_mtime_ns < LOCKS.stat().st_mtime_ns:
            generate()
        handler = partial(SimpleHTTPRequestHandler, directory=SOLUTIONS.parent)
        with ThreadingHTTPServer((args.host, args.port), handler) as server:
            local_host = "127.0.0.1" if args.host == "0.0.0.0" else args.host
            print(f"Open http://{local_host}:{server.server_port}", flush=True)
            if args.host == "0.0.0.0":
                print(f"On another device, use your laptop's LAN IP with port {server.server_port}.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
    else:
        generate()


if __name__ == "__main__":
    main()
