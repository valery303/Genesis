"""Догружает PNG-рендеры фреймов по одному (чтобы не ловить render timeout)."""
import json, os, sys, time, urllib.request, urllib.error

FILE_KEY = "b9q9PVAiJwF0d6y6VuBlWW"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "figma-dump")

def read_token():
    with open(os.path.join(ROOT, ".figma-token"), encoding="utf-8") as f:
        return f.read().strip()

def api_get(url, token):
    req = urllib.request.Request(url, headers={"X-Figma-Token": token})
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode("utf-8"))

def main():
    token = read_token()
    os.makedirs(os.path.join(OUT_DIR, "images"), exist_ok=True)
    doc = json.load(open(os.path.join(OUT_DIR, "document.json"), encoding="utf-8"))
    frames = []
    for page in doc["document"]["children"]:
        for child in page.get("children", []):
            if child["type"] in ("FRAME", "COMPONENT", "SECTION"):
                frames.append((child["id"], child["name"]))

    for node_id, name in frames:
        safe = node_id.replace(":", "-")
        dest = os.path.join(OUT_DIR, "images", f"{safe}.png")
        if os.path.exists(dest):
            print(f"  = уже есть {safe}.png")
            continue
        try:
            img = api_get(f"https://api.figma.com/v1/images/{FILE_KEY}?ids={node_id}&format=png&scale=2", token)
            url = (img.get("images") or {}).get(node_id)
            if url:
                urllib.request.urlretrieve(url, dest)
                print(f"  OK {safe}.png  <- {name}")
            else:
                print(f"  -- нет рендера для {node_id} ({name})")
        except urllib.error.HTTPError as e:
            print(f"  !! {node_id} HTTP {e.code}")
        time.sleep(0.4)

if __name__ == "__main__":
    main()
