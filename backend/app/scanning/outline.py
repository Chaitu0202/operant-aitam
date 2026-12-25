"""Lists the functions and classes in a file, using Tree-sitter."""

from functools import cache
from typing import Any

import tree_sitter_python
import tree_sitter_typescript
from tree_sitter import Language, Node, Parser

from app.scanning.languages import language_of

_KINDS = {
    "function_definition": "function", "function_declaration": "function", "method_definition": "method",
    "class_definition": "class", "class_declaration": "class",
}  # fmt: skip


@cache
def _parser(language: str) -> Parser | None:
    if language == "python":
        return Parser(Language(tree_sitter_python.language()))
    if language == "js":
        return Parser(Language(tree_sitter_typescript.language_tsx()))
    return None


def outline(path: str, language: str, content: str) -> list[dict[str, Any]]:
    """Returns an empty list for languages that are not supported."""
    parser = _parser(language_of(path, language))
    if not parser:
        return []
    parts: list[dict[str, Any]] = []
    waiting: list[Node] = [parser.parse(content.encode()).root_node]
    while waiting:
        node = waiting.pop()
        name = node.child_by_field_name("name")
        if (kind := _KINDS.get(node.type)) and name and name.text:
            parts.append({"kind": kind, "name": name.text.decode(), "line": node.start_point[0] + 1})
        waiting.extend(reversed(node.children))
    return parts
