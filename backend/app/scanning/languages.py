"""Works out which language a file is written in."""

import re

from pygments.lexers import find_lexer_class_for_filename

_ALIASES = {
    "ts": "js", "tsx": "js", "js": "js", "jsx": "js", "mjs": "js", "cjs": "js",
    "typescript": "js", "javascript": "js", "py": "python",
    "sh": "bash", "zsh": "bash", "shell": "bash", "yml": "yaml",
}  # fmt: skip


def language_of(path: str, language: str) -> str:
    """Uploads are labelled by file extension and samples by language name; normalises both."""
    name = re.split(r"[\\/]", path)[-1].lower()
    if re.search(r"^dockerfile(\.|\Z)|\.dockerfile\Z", name):
        return "dockerfile"
    if re.search(r"^\.env(\.|\Z)|\.env\Z", name):
        return "env"
    label = language.lower()
    if label in ("", "text"):
        lexer = find_lexer_class_for_filename(name)
        label = lexer.aliases[0] if lexer and lexer.aliases else label
    return _ALIASES.get(label, label)
