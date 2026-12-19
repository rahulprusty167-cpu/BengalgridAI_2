"""
One-click launcher for BengalGrid AI Web Application
Automatically resolves Node.js path and launches the Vite server.
"""
import os
import sys
import shutil
import socket
import subprocess
import webbrowser
import time
import urllib.parse
import urllib.request
import threading

NODE_PATH = r"C:\Program Files\nodejs"


def is_port_in_use(port=3000, host="127.0.0.1"):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex((host, port)) == 0


def wait_and_open_browser(url="http://localhost:3000", max_wait_sec=15):
    """Actively polls the dev server until it responds before opening the browser."""
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise ValueError(f"Unsupported URL scheme: {parsed.scheme}")
    start_time = time.time()
    while time.time() - start_time < max_wait_sec:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "HealthCheck"})
            # URL scheme verified above as http/https
            with urllib.request.urlopen(req, timeout=1) as resp:  # nosec B310
                if resp.status == 200:
                    print(f"\n[SUCCESS] Vite server is ready and responsive in {round(time.time() - start_time, 2)}s!")
                    print(f"[INFO] Opening dashboard in browser: {url}\n")
                    try:
                        webbrowser.open(url)
                    except Exception as err:
                        print(f"[WARN] Could not launch browser automatically ({err}). Visit {url} manually.")
                    return
        except Exception:
            time.sleep(0.3)
    # Fallback if timeout reached
    print(f"\n[INFO] Opening dashboard in browser: {url}\n")
    try:
        webbrowser.open(url)
    except Exception as err:
        print(f"[WARN] Could not launch browser automatically ({err}). Visit {url} manually.")


def main():
    print("=" * 55)
    print(" Starting BengalGrid AI Smart Grid Digital Twin")
    print("=" * 55)

    project_dir = os.path.dirname(os.path.abspath(__file__))

    if is_port_in_use(3000):
        print("[ERROR] Port 3000 is already in use. Stop the existing process or open http://localhost:3000.")
        sys.exit(1)

    if not os.path.isdir(os.path.join(project_dir, "node_modules")):
        print("[ERROR] 'node_modules' not found. Run 'npm.cmd install' (Windows) or 'npm install' first.")
        sys.exit(1)

    # Ensure Node.js is in PATH on Windows if installed in default location
    if os.path.exists(NODE_PATH) and NODE_PATH not in os.environ.get("PATH", ""):
        os.environ["PATH"] = NODE_PATH + os.pathsep + os.environ.get("PATH", "")

    npm_exec = shutil.which("npm.cmd") or shutil.which("npm")
    if not npm_exec:
        print("[ERROR] npm executable not found. Please install Node.js 18+ and ensure npm is on PATH.")
        sys.exit(1)

    print(f"\n[INFO] Launching Vite server using: {npm_exec}")
    print("[INFO] Dashboard will be live at: http://localhost:3000\n")

    proc = None
    try:
        # npm_exec resolved via shutil.which
        proc = subprocess.Popen([npm_exec, "run", "dev"], cwd=project_dir)  # nosec B603
        threading.Thread(target=wait_and_open_browser, daemon=True).start()
        proc.wait()
    except KeyboardInterrupt:
        print("\nStopping server...")
        if proc and proc.poll() is None:
            proc.terminate()
    except Exception as e:
        print(f"[ERROR] Failed to launch: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
