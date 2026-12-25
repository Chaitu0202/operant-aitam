"""Sends messages to Slack, Microsoft Teams, email and n8n."""

import smtplib
import ssl
from email.message import EmailMessage
from typing import Any
from urllib.parse import urlsplit

import httpx

from app.integrations.base import ServiceError, Settings, web

THIS_COMPUTER = {"localhost", "127.0.0.1"}
#: n8n on this computer, or next to NETRA in docker-compose.yml, needs no HTTPS.
NEARBY_N8N = {*THIS_COMPUTER, "n8n"}


def _post(
    name: str, url: str, body: dict[str, Any], *, headers: dict[str, str] | None = None, nearby: bool = False
) -> None:
    if not nearby and not url.startswith("https://"):
        raise ServiceError(f"The {name} address must start with https://.")
    try:
        with web() as client:
            answer = client.post(url, json=body, headers=headers)
    except (httpx.HTTPError, httpx.InvalidURL):
        raise ServiceError(f"Could not reach {name}. Check your internet connection.") from None
    if not answer.is_success:
        raise ServiceError(f"{name} refused the message. Check the webhook address in .env.")


def send_slack(settings: Settings, title: str, lines: list[str]) -> None:
    text = "\n".join([f"*{title}*", *(f"• {line}" for line in lines)])
    # Otherwise text from a file could mention everyone in the channel.
    for plain, safe in (("&", "&amp;"), ("<", "&lt;"), (">", "&gt;")):
        text = text.replace(plain, safe)
    _post("Slack", settings["SLACK_WEBHOOK_URL"], {"text": text})


def send_teams(settings: Settings, title: str, lines: list[str]) -> None:
    body: list[dict[str, Any]] = [{"type": "TextBlock", "text": title, "weight": "Bolder", "wrap": True}]
    body += [{"type": "TextBlock", "text": line, "wrap": True} for line in lines]
    card = {"type": "AdaptiveCard", "version": "1.4", "body": body}
    attachment = {"contentType": "application/vnd.microsoft.card.adaptive", "content": card}
    _post("Teams", settings["TEAMS_WEBHOOK_URL"], {"type": "message", "attachments": [attachment]})


def send_n8n(settings: Settings, title: str, lines: list[str]) -> None:
    """Starts an n8n workflow. The secret lets the workflow refuse calls that are not from NETRA."""
    address = urlsplit(settings["N8N_WEBHOOK_URL"])
    _post(
        "n8n", settings["N8N_WEBHOOK_URL"], {"source": "netra", "title": title, "lines": lines},
        headers={"X-Netra-Secret": settings["N8N_WEBHOOK_SECRET"]},
        nearby=address.scheme == "http" and address.hostname in NEARBY_N8N,
    )  # fmt: skip


def send_email(settings: Settings, title: str, lines: list[str]) -> None:
    message = EmailMessage()
    message["Subject"] = " ".join(title.split())
    message["From"] = settings["EMAIL_FROM"]
    message["To"] = settings["EMAIL_TO"]
    message.set_content("\n".join([title, "", *(f"- {line}" for line in lines)]))
    host, port = settings["SMTP_HOST"], settings["SMTP_PORT"] or "587"
    secure = ssl.create_default_context()
    try:
        server = (
            smtplib.SMTP_SSL(host, 465, timeout=20, context=secure)
            if port == "465"
            else smtplib.SMTP(host, int(port), timeout=20)
        )
        with server:
            # Never sends a password or a message over an open connection, except on this computer.
            if port != "465" and host not in THIS_COMPUTER:
                server.starttls(context=secure)
            if settings["SMTP_USER"]:
                server.login(settings["SMTP_USER"], settings["SMTP_PASSWORD"])
            server.send_message(message)
    except (smtplib.SMTPException, OSError, ValueError):
        raise ServiceError("The email could not be sent. Check the SMTP_ and EMAIL_ values in .env.") from None
