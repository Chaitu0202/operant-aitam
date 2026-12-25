"""Every service on the Integrations page, besides the code hosts."""

from typing import Any

from app.integrations.alerts import send_email, send_n8n, send_slack, send_teams
from app.integrations.base import Channel, Service
from app.integrations.clouds import check_aws, check_azure, check_google_cloud
from app.integrations.code_hosts import CODE_HOSTS
from app.integrations.databases import check_atlas, check_mysql, check_postgres
from app.integrations.infrastructure import check_documents, check_images, check_kubernetes, check_terraform

SERVICES = {
    "conn-aws": Service(
        "Amazon Web Services", ("SecurityAudit",),
        "Finds public storage, old access keys and a root user without a second sign-in step.",
        ("AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"), check_aws, ("AWS_SESSION_TOKEN", "AWS_REGION"),
    ),
    "conn-azure": Service(
        "Microsoft Azure", ("Reader", "Application.Read.All"),
        "Finds public storage, remote access open to the internet and app secrets that expire soon.",
        ("AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET", "AZURE_SUBSCRIPTION_ID"), check_azure,
    ),
    "conn-gcp": Service(
        "Google Cloud Platform", ("roles/iam.securityReviewer",),
        "Finds public storage and old service account keys.", ("GCP_KEY_FILE",), check_google_cloud,
    ),
    "conn-postgres": Service(
        "PostgreSQL", ("server settings",),
        "Checks encryption, password storage and user rights. Never reads your tables.",
        ("POSTGRES_CHECK_URL",), check_postgres,
    ),
    "conn-mysql": Service(
        "MySQL", ("server settings", "mysql.user"),
        "Checks encryption and users without a password. Never reads your tables.",
        ("MYSQL_CHECK_URL",), check_mysql,
    ),
    "conn-mongo": Service(
        "MongoDB Atlas", ("Project Read Only",),
        "Checks who can reach your clusters, and that they have backups.",
        ("ATLAS_PUBLIC_KEY", "ATLAS_PRIVATE_KEY", "ATLAS_PROJECT_ID"), check_atlas,
    ),
    "conn-docker": Service(
        "Docker images", ("pull",), "Checks images for built-in keys and root access.", (), check_images,
        ("DOCKER_USERNAME", "DOCKER_TOKEN", "DOCKER_REGISTRY"), target="image:tag",
    ),
    "conn-k8s": Service(
        "Kubernetes", ("workloads:read",), "Finds over-privileged containers and plain-text secrets.",
        ("KUBE_CONTEXT",), check_kubernetes,
    ),
    "conn-terraform": Service(
        "Terraform Cloud", ("workspaces:read", "variables:read"), "Finds secrets stored as readable variables.",
        ("TFC_TOKEN", "TFC_ORGANIZATION"), check_terraform,
    ),
    "conn-docs": Service(
        "Document storage", ("files:read",), "Finds personal data and keys in the text files of one folder.",
        ("DOCUMENTS_FOLDER",), check_documents,
    ),
}  # fmt: skip

_WHEN = "when a new critical or high issue is found."
CHANNELS = {
    "conn-slack": Channel(
        "Slack", ("send to one channel",), f"Sends a message {_WHEN}", ("SLACK_WEBHOOK_URL",), send_slack,
    ),
    "conn-teams": Channel(
        "Microsoft Teams", ("send to one channel",), f"Sends a message {_WHEN}", ("TEAMS_WEBHOOK_URL",), send_teams,
    ),
    "conn-n8n": Channel(
        "n8n", ("start one workflow",), f"Starts a workflow {_WHEN}", ("N8N_WEBHOOK_URL", "N8N_WEBHOOK_SECRET"),
        send_n8n,
    ),
    "conn-email": Channel(
        "Email", ("send email",), f"Sends an email {_WHEN}", ("SMTP_HOST", "EMAIL_FROM", "EMAIL_TO"), send_email,
        ("SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD"),
    ),
}  # fmt: skip

_CATEGORIES = {
    "Development": ("conn-github", "conn-gitlab", "conn-bitbucket"),
    "Cloud": ("conn-aws", "conn-azure", "conn-gcp"),
    "Databases": ("conn-postgres", "conn-mysql", "conn-mongo"),
    "Communication": ("conn-slack", "conn-teams", "conn-email", "conn-n8n"),
    "Infrastructure": ("conn-docker", "conn-k8s", "conn-terraform"),
    "Documents and Storage": ("conn-docs",),
}


def starting_connectors() -> list[dict[str, Any]]:
    """Every service, not connected yet."""
    connectors = []
    for category, ids in _CATEGORIES.items():
        for connector_id in ids:
            service = SERVICES.get(connector_id) or CHANNELS.get(connector_id)
            host = CODE_HOSTS.get(connector_id)
            connectors.append(
                {
                    "id": connector_id,
                    "kind": "code" if host else "alerts" if connector_id in CHANNELS else "service",
                    "name": host.name if host else service.name if service else "",
                    "category": category,
                    "description": service.description
                    if service
                    else "Scans a repository now, and again when it has new commits.",
                    "permissions": list(service.permissions) if service else ["repository:read"],
                    "target": "owner/repository" if host else getattr(service, "target", ""),
                    "status": "available",
                    "monitoring": False,
                    "dataSources": "Not connected",
                    "targets": [],
                }
            )
    return connectors


def missing_settings(connector_id: str) -> list[str]:
    service = SERVICES.get(connector_id) or CHANNELS.get(connector_id)
    return service.missing() if service else []


def refreshed(state: dict[str, Any]) -> dict[str, Any]:
    """Workspaces saved before connections were real get the current list. Repositories stay connected."""
    saved = {c["id"]: c for c in state["connectors"] if "kind" in c}
    used = {r["source"]["connectorId"] for r in state["repositories"] if "source" in r}
    state["connectors"] = [
        saved.get(c["id"]) or ({**c, "status": "connected", "monitoring": True} if c["id"] in used else c)
        for c in starting_connectors()
    ]
    return state
