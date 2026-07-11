"""Тянет приоритетные фреймы с backoff-повторами при 429."""
import json, os, time, urllib.request, urllib.error

FILE_KEY = "b9q9PVAiJwF0d6y6VuBlWW"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "figma-dump", "images")
# id -> имя
NODES = {
    "3:5747": "ide-view",
    "3:4958": "history-1",
    "3:5353": "history-2",
    "3:3399": "profile-6",
    "3:3906": "profile-7",
    "3:4413": "profile-8",
}

def token():
    return open(os.path.join(ROOT, ".figma-token"), encoding="utf-8").read().strip()

def get(url, t):
    req = urllib.request.Request(url, headers={"X-Figma-Token": t})
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read().decode())

def main():
    os.makedirs(OUT, exist_ok=True)
    t = token()
    for node_id, name in NODES.items():
        safe = node_id.replace(":", "-")
        dest = os.path.join(OUT, f"{safe}.png")
        if os.path.exists(dest):
            print(f"= {safe}.png"); continue
        delay = 20
        for attempt in range(6):
            try:
                img = get(f"https://api.figma.com/v1/images/{FILE_KEY}?ids={node_id}&format=png&scale=2", t)
                url = (img.get("images") or {}).get(node_id)
                if url:
                    urllib.request.urlretrieve(url, dest)
                    print(f"OK {safe}.png <- {name}")
                break
            except urllib.error.HTTPError as e:
                if e.code == 429:
                    print(f".. {node_id} 429, жду {delay}s")
                    time.sleep(delay); delay = min(delay * 2, 90)
                else:
                    print(f"!! {node_id} HTTP {e.code}"); break
        time.sleep(8)
    print("DONE")

if __name__ == "__main__":
    main()
