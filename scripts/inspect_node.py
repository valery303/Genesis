"""Печатает дерево узла Figma с текстом, размерами и цветами — для точной вёрстки."""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
doc = json.load(open(os.path.join(ROOT, "figma-dump", "document.json"), encoding="utf-8"))

TARGET = sys.argv[1] if len(sys.argv) > 1 else "3:5747"

def find(node, nid):
    if node.get("id") == nid:
        return node
    for c in node.get("children", []):
        r = find(c, nid)
        if r:
            return r
    return None

def rgba(c):
    if not c:
        return ""
    r, g, b = int(c["r"]*255), int(c["g"]*255), int(c["b"]*255)
    a = c.get("a", 1)
    return f"#{r:02x}{g:02x}{b:02x}" + (f"({a:.2f})" if a < 1 else "")

def fills(node):
    out = []
    for f in node.get("fills", []) or []:
        if f.get("type") == "SOLID" and f.get("visible", True):
            out.append(rgba({**f["color"], "a": f.get("opacity", f["color"].get("a",1))}))
    return ",".join(out)

def walk(node, depth=0):
    pad = "  " * depth
    t = node.get("type")
    name = node.get("name","")
    bb = node.get("absoluteBoundingBox") or {}
    size = f"{int(bb.get('width',0))}x{int(bb.get('height',0))}" if bb else ""
    extra = ""
    if t == "TEXT":
        st = node.get("style", {})
        extra = f' TEXT="{node.get("characters","")}" {int(st.get("fontSize",0))}px w{st.get("fontWeight","")} {fills(node)}'
    else:
        f = fills(node)
        if f:
            extra = f" fill={f}"
        r = node.get("cornerRadius")
        if r:
            extra += f" r={r}"
    print(f"{pad}[{t}] {name} {size}{extra}")
    for c in node.get("children", []):
        walk(c, depth+1)

root = find(doc["document"], TARGET)
if not root:
    sys.exit(f"Не нашёл узел {TARGET}")
walk(root)
