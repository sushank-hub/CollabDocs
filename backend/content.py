"""Allowlisted TipTap JSON. Never store or return arbitrary HTML."""
import json
from markdown_it import MarkdownIt

MAX_CONTENT = 250_000
MAX_FILE = 64 * 1024
BLOCKS = {"paragraph", "heading", "bulletList", "orderedList", "blockquote", "codeBlock", "horizontalRule"}
INLINE = {"text", "hardBreak"}
MARKS = {"bold", "italic", "underline", "strike", "code"}

def paragraph(value=""):
    return {"type": "paragraph", **({"content": [{"type": "text", "text": value}]} if value else {})}

def blank():
    return {"type": "doc", "content": [paragraph()]}

def validate_content(value):
    if len(json.dumps(value, ensure_ascii=False).encode("utf-8")) > MAX_CONTENT:
        raise ValueError("Document content limit is 250 KB.")
    def visit(node, allowed, depth=0):
        if depth > 25 or not isinstance(node, dict) or not isinstance(node.get("type"), str) or node.get("type") not in allowed:
            raise ValueError("Unsupported document structure.")
        kind = node["type"]
        if set(node) - {"type", "content", "attrs", "text", "marks"}:
            raise ValueError("Unsupported node properties.")
        attrs = node.get("attrs", {})
        if not isinstance(attrs, dict):
            raise ValueError("Invalid attributes.")
        if kind == "heading":
            if set(attrs) != {"level"} or type(attrs["level"]) is not int or not 1 <= attrs["level"] <= 6:
                raise ValueError("Invalid heading.")
        elif kind == "orderedList":
            if set(attrs) - {"start", "type"} or type(attrs.get("start", 1)) is not int or not 1 <= attrs.get("start", 1) <= 999999 or attrs.get("type") is not None:
                raise ValueError("Invalid list start.")
        elif kind == "codeBlock":
            if set(attrs) - {"language"} or attrs.get("language") is not None:
                raise ValueError("Unsupported code language.")
        elif attrs:
            raise ValueError("Unsupported attributes.")
        if kind == "text":
            if not isinstance(node.get("text"), str) or not node["text"] or "content" in node:
                raise ValueError("Invalid text.")
            marks = node.get("marks", [])
            if not isinstance(marks, list) or any(not isinstance(m, dict) or set(m) != {"type"} or not isinstance(m["type"], str) or m["type"] not in MARKS for m in marks):
                raise ValueError("Unsupported formatting.")
            return
        if "text" in node or "marks" in node:
            raise ValueError("Text properties on a non-text node.")
        children = node.get("content", [])
        if not isinstance(children, list):
            raise ValueError("Invalid content.")
        permitted = {"doc": BLOCKS, "blockquote": BLOCKS, "listItem": BLOCKS, "bulletList": {"listItem"}, "orderedList": {"listItem"}, "paragraph": INLINE, "heading": INLINE, "codeBlock": {"text"}}.get(kind, set())
        if kind in {"doc", "blockquote", "listItem", "bulletList", "orderedList"} and not children:
            raise ValueError("Empty document container.")
        if kind == "listItem" and (not isinstance(children[0], dict) or children[0].get("type") != "paragraph"):
            raise ValueError("List items must start with a paragraph.")
        for child in children:
            visit(child, permitted, depth + 1)
    visit(value, {"doc"})
    return value

def markdown_content(text):
    # MarkdownIt supplies a token stream, so no raw HTML is inserted in the editor.
    root = {"type": "doc", "content": []}
    stack = [root]
    containers = {"paragraph": "paragraph", "heading": "heading", "bullet_list": "bulletList", "ordered_list": "orderedList", "list_item": "listItem", "blockquote": "blockquote"}
    def append(node):
        stack[-1].setdefault("content", []).append(node)
    for token in MarkdownIt("commonmark", {"html": False}).parse(text):
        name = token.type
        if name.endswith("_open") and name[:-5] in containers:
            kind = containers[name[:-5]]
            node = {"type": kind, "content": []}
            if kind == "heading": node["attrs"] = {"level": int(token.tag[1:])}
            if kind == "orderedList": node["attrs"] = {"start": int(token.attrGet("start") or 1)}
            append(node)
            stack.append(node)
        elif name.endswith("_close") and name[:-6] in containers:
            node = stack.pop()
            if node["type"] == "listItem" and (not node["content"] or node["content"][0]["type"] != "paragraph"):
                node["content"].insert(0, paragraph())
            if node["type"] == "blockquote" and not node["content"]:
                node["content"].append(paragraph())
        elif name == "inline":
            marks = []
            for child in token.children or []:
                mark = {"strong_open": "bold", "em_open": "italic"}.get(child.type)
                if mark:
                    marks.append(mark)
                elif child.type in {"strong_close", "em_close"}:
                    marks.remove("bold" if child.type == "strong_close" else "italic")
                elif child.type in {"softbreak", "hardbreak"}:
                    append({"type": "hardBreak"})
                elif child.type in {"text", "code_inline", "image"} and child.content:
                    active = marks + (["code"] if child.type == "code_inline" else [])
                    append({"type": "text", "text": child.content, **({"marks": [{"type": m} for m in active]} if active else {})})
        elif name in {"fence", "code_block"}:
            append({"type": "codeBlock", "content": [{"type": "text", "text": token.content.rstrip("\n")}] if token.content.rstrip("\n") else []})
        elif name == "hr":
            append({"type": "horizontalRule"})
    return root if root["content"] else blank()

def import_content(filename, raw):
    ext = filename.lower().rsplit(".", 1)[-1]
    if ext not in {"txt", "md"}:
        raise ValueError("Only .txt and .md files are supported.")
    if not raw or len(raw) > MAX_FILE:
        raise ValueError("Choose a non-empty file up to 64 KB.")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValueError("File must be UTF-8 encoded.") from None
    if not text.strip() or "\x00" in text:
        raise ValueError("File must contain readable text.")
    result = markdown_content(text) if ext == "md" else {"type": "doc", "content": [paragraph(line) for line in text.splitlines()]}
    return validate_content(result)
