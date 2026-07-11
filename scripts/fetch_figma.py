"""
Выгрузка макета Figma через REST API (работает на бесплатном тарифе).
Использует только стандартную библиотеку — никаких зависимостей.

Запуск:
    python scripts/fetch_figma.py

Токен читается из файла .figma-token в корне проекта (он в .gitignore).
Результат кладётся в figma-dump/ (тоже в .gitignore):
    - document.json       полный JSON файла
    - <node>.json         поддеревья запрошенных фреймов
    - images/*.png        рендеры фреймов (по 2x)
"""
import json
import os
import sys
import urllib.request
import urllib.error

FILE_KEY = "b9q9PVAiJwF0d6y6VuBlWW"
# Фреймы, которые нас интересуют. 0:1 — корень страницы; при желании добавь node-id конкретных экранов.
NODE_IDS = ["0:1"]

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKEN_FILE = os.path.join(ROOT, ".figma-token")
OUT_DIR = os.path.join(ROOT, "figma-dump")


def read_token():
    if not os.path.exists(TOKEN_FILE):
        sys.exit(f"Нет файла с токеном: {TOKEN_FILE}")
    with open(TOKEN_FILE, encoding="utf-8") as f:
        token = f.read().strip()
    if not token or token.startswith("PASTE_"):
        sys.exit("Вставь реальный Figma-токен в .figma-token")
    return token


def api_get(url, token):
    req = urllib.request.Request(url, headers={"X-Figma-Token": token})
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")
        sys.exit(f"HTTP {e.code} при запросе {url}\n{body}")


def main():
    token = read_token()
    os.makedirs(os.path.join(OUT_DIR, "images"), exist_ok=True)

    # 1) весь документ
    print("→ Тяну структуру файла…")
    doc = api_get(f"https://api.figma.com/v1/files/{FILE_KEY}", token)
    with open(os.path.join(OUT_DIR, "document.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=2)
    print(f"  ✓ document.json ({doc.get('name')})")

    # список верхнеуровневых фреймов — чтобы понять, какие экраны есть
    pages = doc["document"]["children"]
    print("\nСтраницы и фреймы в файле:")
    frame_ids = []
    for page in pages:
        print(f"  ▸ Страница: {page['name']}")
        for child in page.get("children", []):
            print(f"      - {child['type']}: {child['name']}  (id={child['id']})")
            if child["type"] in ("FRAME", "COMPONENT", "SECTION"):
                frame_ids.append(child["id"])

    # 2) рендеры фреймов в PNG @2x
    if frame_ids:
        ids_param = ",".join(frame_ids)
        print("\n→ Запрашиваю PNG-рендеры фреймов…")
        img = api_get(
            f"https://api.figma.com/v1/images/{FILE_KEY}?ids={ids_param}&format=png&scale=2",
            token,
        )
        for node_id, url in (img.get("images") or {}).items():
            if not url:
                continue
            safe = node_id.replace(":", "-")
            dest = os.path.join(OUT_DIR, "images", f"{safe}.png")
            urllib.request.urlretrieve(url, dest)
            print(f"  ✓ images/{safe}.png")

    print("\nГотово. Смотри папку figma-dump/")


if __name__ == "__main__":
    main()
