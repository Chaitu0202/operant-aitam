"""Read-only checks of container images, Kubernetes, Terraform Cloud and document folders."""

import json
import re
import subprocess
from pathlib import Path
from typing import Any

import httpx

from app.integrations.base import Report, ServiceError, Settings, counted, read, web

Json = dict[str, Any]
#: Only these registries are contacted, so an image name cannot point NETRA at a private address.
REGISTRIES = {"docker.io", "ghcr.io", "quay.io", "mcr.microsoft.com", "public.ecr.aws", "gcr.io"}
MAX_DOCUMENTS, MAX_DOCUMENT_SIZE = 5000, 1_000_000
_PART = r"[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*"
_IMAGE = re.compile(rf"{_PART}(?:/{_PART})*(?::\w[\w.-]{{0,127}})?", re.ASCII)
_LOOKS_SECRET = re.compile(r"secret|password|passwd|token|api_?key|private_?key", re.IGNORECASE)
_MANIFESTS = ", ".join(
    f"application/vnd.{kind}+json"
    for kind in (
        "oci.image.index.v1", "docker.distribution.manifest.list.v2", "oci.image.manifest.v1",
        "docker.distribution.manifest.v2",
    )
)  # fmt: skip


def image_parts(text: str, own_registry: str = "") -> tuple[str, str, str]:
    """Splits "node:20" into docker.io, library/node and 20."""
    name = text.strip().removeprefix("https://").removeprefix("docker.io/")
    first, _, rest = name.partition("/")
    registry = first if rest and ("." in first or ":" in first) else "docker.io"
    if registry != "docker.io":
        name = rest
    if registry not in REGISTRIES | {own_registry} or not _IMAGE.fullmatch(name):
        raise ServiceError("Write the image as name:tag, such as node:20 or ghcr.io/owner/app:1.0.")
    path, _, tag = name.partition(":")
    return registry, path if "/" in path or registry != "docker.io" else f"library/{path}", tag or "latest"


def _image_settings(client: httpx.Client, settings: Settings, text: str) -> Json:
    registry, path, tag = image_parts(text, settings["DOCKER_REGISTRY"])
    own = registry == (settings["DOCKER_REGISTRY"] or "docker.io") and settings["DOCKER_TOKEN"]
    login = httpx.BasicAuth(settings["DOCKER_USERNAME"], settings["DOCKER_TOKEN"]) if own else None
    base = f"https://{'registry-1.docker.io' if registry == 'docker.io' else registry}/v2/{path}"
    headers = {"Accept": _MANIFESTS}
    try:
        # Registries answer the first request with where to get a token, also for public images.
        answer = client.get(f"{base}/manifests/{tag}", headers=headers)
        challenge = dict(re.findall(r'(\w+)="([^"]*)"', answer.headers.get("www-authenticate", "")))
        if answer.status_code == 401 and challenge.get("realm", "").startswith("https://"):
            scope = {"service": challenge.get("service", ""), "scope": f"repository:{path}:pull"}
            token = client.get(challenge["realm"], params=scope, auth=login or httpx.USE_CLIENT_DEFAULT).json()
            headers["Authorization"] = f"Bearer {token.get('token') or token.get('access_token')}"
        elif answer.status_code == 401 and login:
            client.auth = login
    except (httpx.HTTPError, ValueError):
        raise ServiceError(f"Could not reach {registry}.") from None
    try:
        manifest = read(client, registry, f"{base}/manifests/{tag}", headers=headers)
        if choices := manifest.get("manifests"):
            usual = [m for m in choices if m.get("platform", {}).get("architecture") == "amd64"]
            manifest = read(client, registry, f"{base}/manifests/{(usual or choices)[0]['digest']}", headers=headers)
        return read(client, registry, f"{base}/blobs/{manifest['config']['digest']}", headers=headers)
    except (ServiceError, KeyError):
        raise ServiceError(f"{text} was not found, or it is private.") from None


def check_images(settings: Settings, targets: list[str]) -> Report:
    report = Report(counted(len(targets), "image"))
    for text in targets:
        try:
            with web(follow_redirects=True) as client:
                image = _image_settings(client, settings, text)
        except ServiceError as problem:
            if len(targets) == 1:
                raise
            report.skipped.append(f"{text} ({problem})")
            continue
        report.checked += 1
        options = image.get("config") or {}
        user = options.get("User") or ""
        if user.split(":")[0] in ("", "root", "0"):
            report.add(
                "medium", "Container image runs as root", f"image/{text}",
                "If the app is broken into, the attacker controls the whole container.",
                "Add a USER line with a normal user to the Dockerfile.", f"USER {user or 'not set'}",
            )  # fmt: skip
        # Settings and build steps stay readable for everyone who can download the image.
        steps = [h.get("created_by", "") for h in image.get("history") or []]
        report.texts[f"image/{text}"] = "\n".join([*(options.get("Env") or []), *steps])
    return report


def _pod(item: Json) -> Json:
    spec = item.get("spec", {})
    spec = spec.get("jobTemplate", {}).get("spec", spec)
    return spec.get("template", {}).get("spec", spec)


def check_kubernetes(settings: Settings, _targets: list[str]) -> Report:
    command = [
        "kubectl", f"--context={settings['KUBE_CONTEXT']}", "--request-timeout=20s", "get",
        "deployments,statefulsets,daemonsets,cronjobs,pods", "--all-namespaces", "-o", "json",
    ]  # fmt: skip
    try:
        done = subprocess.run(
            command, capture_output=True, encoding="utf-8", timeout=60, check=False, stdin=subprocess.DEVNULL
        )
    except FileNotFoundError:
        raise ServiceError("kubectl is not installed on the computer that runs NETRA.") from None
    except subprocess.TimeoutExpired:
        raise ServiceError("The cluster did not answer in time.") from None
    if done.returncode:
        raise ServiceError("kubectl could not read the cluster. Check KUBE_CONTEXT and your access.")
    # Pods that belong to a deployment repeat its settings.
    items = [i for i in json.loads(done.stdout)["items"] if not i["metadata"].get("ownerReferences")]
    report = Report(counted(len(items), "workload"), checked=len(items))
    for item in items:
        pod, about = _pod(item), item["metadata"]
        place = f"k8s/{about.get('namespace', 'default')}/{about['name']}"
        if pod.get("hostNetwork") or pod.get("hostPID"):
            report.add(
                "high", "Container shares the server's network or processes", place,
                "It can see traffic or programs of other containers.", "Remove hostNetwork and hostPID.",
            )  # fmt: skip
        for box in [*pod.get("initContainers", []), *pod.get("containers", [])]:
            name = f"{place}/{box['name']}"
            safety = {**(pod.get("securityContext") or {}), **(box.get("securityContext") or {})}
            if safety.get("privileged"):
                report.add(
                    "critical", "Container runs privileged", name,
                    "A privileged container can reach the server it runs on.", "Set privileged: false.",
                )  # fmt: skip
            elif safety.get("runAsUser") == 0:
                report.add(
                    "medium", "Container runs as root", name, "Root makes a break-in much worse.",
                    "Set runAsNonRoot: true and a normal runAsUser.",
                )  # fmt: skip
            for setting in box.get("env") or []:
                if setting.get("value") and _LOOKS_SECRET.search(setting["name"]):
                    report.add(
                        "high", "Secret stored as plain text", f"{name}/{setting['name']}",
                        "Everyone who can read the deployment can read it.", "Use a Kubernetes secret instead.",
                        "Value hidden",
                    )  # fmt: skip
    return report


def check_terraform(settings: Settings, _targets: list[str]) -> Report:
    base, service = "https://app.terraform.io/api/v2", "Terraform Cloud"
    with web(headers={"Authorization": f"Bearer {settings['TFC_TOKEN']}"}) as client:
        spaces: list[Json] = []
        page: int | None = 1
        while page:
            url = f"{base}/organizations/{settings['TFC_ORGANIZATION']}/workspaces"
            answer = read(client, service, url, params={"page[size]": 100, "page[number]": page})
            spaces += answer["data"]
            page = answer.get("meta", {}).get("pagination", {}).get("next-page")
        report = Report(counted(len(spaces), "workspace"), checked=len(spaces))
        for space in spaces:
            name = space["attributes"]["name"]
            try:
                variables = read(client, service, f"{base}/workspaces/{space['id']}/vars")["data"]
            except ServiceError:
                report.skipped.append(f"variables of {name}")
                continue
            for variable in (v["attributes"] for v in variables):
                if not variable["sensitive"] and variable.get("value") and _LOOKS_SECRET.search(variable["key"]):
                    report.add(
                        "high", "Secret stored as a readable variable", f"terraform/{name}/{variable['key']}",
                        "Everyone who can open the workspace can read it.",
                        "Replace the value, then mark the variable as sensitive.", "Value hidden",
                    )  # fmt: skip
    return report


def check_documents(settings: Settings, _targets: list[str]) -> Report:
    root = Path(settings["DOCUMENTS_FOLDER"]).expanduser()
    if not root.is_dir():
        raise ServiceError("DOCUMENTS_FOLDER is not a folder that can be opened.")
    report = Report(personal_data=True)
    unread = 0
    for path in root.rglob("*"):
        if path.is_symlink() or not path.is_file():
            continue
        if report.checked >= MAX_DOCUMENTS:
            report.skipped.append(f"files after the first {MAX_DOCUMENTS:,}")
            break
        try:
            if path.stat().st_size > MAX_DOCUMENT_SIZE:
                raise ValueError
            text = path.read_text(encoding="utf-8")
        except (OSError, ValueError):
            unread += 1
            continue
        report.checked += 1
        report.texts[path.relative_to(root).as_posix()] = text
    if unread:
        report.skipped.append(f"{counted(unread, 'file')} NETRA cannot read (PDF, Word, very large)")
    report.covers = f"{counted(report.checked, 'document')} in {root.name}"
    return report
