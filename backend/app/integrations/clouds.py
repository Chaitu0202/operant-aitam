"""Read-only checks of AWS, Azure and Google Cloud."""

from collections.abc import Callable
from typing import Any

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2 import service_account

from app.integrations.base import OLD_KEY_DAYS, Report, ServiceError, Settings, age_in_days, counted, read, web

PUBLIC = {"allUsers", "allAuthenticatedUsers"}
ANYWHERE = {"*", "0.0.0.0/0", "::/0", "Internet"}


def _attempt(report: Report, what: str, step: Callable[[], None]) -> None:
    """One part that may not be read must not stop the others."""
    try:
        step()
    except (ServiceError, ClientError, BotoCoreError):
        report.skipped.append(what)


def check_aws(settings: Settings, _targets: list[str]) -> Report:
    session = boto3.Session(
        aws_access_key_id=settings["AWS_ACCESS_KEY_ID"], aws_secret_access_key=settings["AWS_SECRET_ACCESS_KEY"],
        aws_session_token=settings["AWS_SESSION_TOKEN"] or None, region_name=settings["AWS_REGION"] or "us-east-1",
    )  # fmt: skip
    options = Config(connect_timeout=10, read_timeout=20, retries={"max_attempts": 2})

    def client(name: str) -> Any:
        return session.client(name, config=options)

    try:
        account = client("sts").get_caller_identity()["Account"]
    except ClientError:
        raise ServiceError("AWS refused the key. Check AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.") from None
    except (BotoCoreError, ValueError):
        raise ServiceError("Could not reach AWS. Check AWS_REGION and your internet connection.") from None
    report = Report(f"Account {account}")
    iam, s3 = client("iam"), client("s3")

    def root_user() -> None:
        if not iam.get_account_summary()["SummaryMap"].get("AccountMFAEnabled"):
            report.add(
                "critical", "Root user has no second sign-in step", "aws/root",
                "Anyone who learns the root password controls the whole account.", "Turn on MFA for the root user.",
            )  # fmt: skip

    def old_keys() -> None:
        for page in iam.get_paginator("list_users").paginate():
            for user in page["Users"]:
                report.checked += 1
                for key in iam.list_access_keys(UserName=user["UserName"])["AccessKeyMetadata"]:
                    days = age_in_days(key["CreateDate"])
                    if key["Status"] == "Active" and days > OLD_KEY_DAYS:
                        report.add(
                            "medium", "Old access key still active", f"aws/iam/{user['UserName']}",
                            f"The key is more than {OLD_KEY_DAYS} days old, so it is more likely to have leaked.",
                            "Create a new key, switch to it, then delete the old one.",
                        )  # fmt: skip

    def buckets() -> None:
        try:
            wide = client("s3control").get_public_access_block(AccountId=account)["PublicAccessBlockConfiguration"]
        except ClientError:
            wide = {}
        blocked = wide.get("RestrictPublicBuckets") and wide.get("IgnorePublicAcls")
        for name in (bucket["Name"] for bucket in s3.list_buckets()["Buckets"]):
            report.checked += 1
            if blocked:
                continue
            try:
                public = s3.get_bucket_policy_status(Bucket=name)["PolicyStatus"]["IsPublic"]
            except ClientError as problem:
                if problem.response["Error"]["Code"] == "NoSuchBucketPolicy":
                    public = False
                else:
                    report.skipped.append(f"bucket {name}")
                    continue
            try:
                grants = s3.get_bucket_acl(Bucket=name)["Grants"]
                public = public or any("/groups/global/" in g["Grantee"].get("URI", "") for g in grants)
            except ClientError:
                report.skipped.append(f"access list of {name}")
            if public:
                report.add(
                    "critical", "Public storage bucket", f"aws/s3/{name}", "Anyone on the internet can open its files.",
                    "Block public access, unless this bucket is meant to be a public website.",
                )  # fmt: skip

    _attempt(report, "root user", root_user)
    _attempt(report, "users and access keys", old_keys)
    _attempt(report, "storage buckets", buckets)
    return report


def check_azure(settings: Settings, _targets: list[str]) -> Report:
    subscription = settings["AZURE_SUBSCRIPTION_ID"]
    base = f"https://management.azure.com/subscriptions/{subscription}/providers"
    with web() as client:

        def login(scope: str) -> dict[str, str]:
            form = {
                "grant_type": "client_credentials", "client_id": settings["AZURE_CLIENT_ID"],
                "client_secret": settings["AZURE_CLIENT_SECRET"], "scope": scope,
            }  # fmt: skip
            url = f"https://login.microsoftonline.com/{settings['AZURE_TENANT_ID']}/oauth2/v2.0/token"
            try:
                answer = client.post(url, data=form)
            except Exception:
                raise ServiceError("Could not reach Azure. Check your internet connection.") from None
            if not answer.is_success:
                raise ServiceError("Azure refused the sign-in. Check the AZURE_ values in .env.")
            return {"Authorization": f"Bearer {answer.json()['access_token']}"}

        def pages(url: str, headers: dict[str, str]) -> list[Any]:
            items: list[Any] = []
            while url:
                page = read(client, "Azure", url, headers=headers)
                items += page.get("value", [])
                url = page.get("nextLink") or page.get("@odata.nextLink") or ""
            return items

        manage = login("https://management.azure.com/.default")
        report = Report(f"Subscription {subscription[:8]}…")

        def storage() -> None:
            for account in pages(f"{base}/Microsoft.Storage/storageAccounts?api-version=2023-01-01", manage):
                report.checked += 1
                place, options = f"azure/storage/{account['name']}", account.get("properties", {})
                if options.get("allowBlobPublicAccess"):
                    report.add(
                        "high", "Storage account allows public files", place,
                        "Any container in it can be opened to the internet.", "Turn off blob public access.",
                    )  # fmt: skip
                if options.get("supportsHttpsTrafficOnly") is False:
                    report.add(
                        "medium", "Storage accepts unencrypted traffic", place,
                        "Files could be read on the way.", "Require secure transfer.",
                    )  # fmt: skip

        def firewalls() -> None:
            url = f"{base}/Microsoft.Network/networkSecurityGroups?api-version=2023-09-01"
            for group in pages(url, manage):
                report.checked += 1
                for rule in group.get("properties", {}).get("securityRules", []):
                    r = rule["properties"]
                    sources = {r.get("sourceAddressPrefix"), *(r.get("sourceAddressPrefixes") or [])}
                    ports = {r.get("destinationPortRange"), *(r.get("destinationPortRanges") or [])}
                    inbound = r["access"] == "Allow" and r["direction"] == "Inbound"
                    if inbound and sources & ANYWHERE and ports & {"*", "22", "3389"}:
                        report.add(
                            "high", "Remote access open to the internet",
                            f"azure/network/{group['name']}/{rule['name']}",
                            "Anyone can try to sign in to these machines.",
                            "Allow only your own addresses, or use a VPN.",
                        )  # fmt: skip

        def app_secrets() -> None:
            graph = login("https://graph.microsoft.com/.default")
            url = "https://graph.microsoft.com/v1.0/applications?$select=displayName,passwordCredentials"
            for app in pages(url, graph):
                report.checked += 1
                for secret in app.get("passwordCredentials", []):
                    if 0 <= -age_in_days(secret["endDateTime"]) <= 30:
                        report.add(
                            "medium", "App secret expires within 30 days", f"azure/apps/{app['displayName']}",
                            "The app stops working when it expires.", "Create a new secret and switch to it.",
                        )  # fmt: skip

        _attempt(report, "storage accounts", storage)
        _attempt(report, "network rules", firewalls)
        _attempt(report, "app secrets", app_secrets)
    return report


def check_google_cloud(settings: Settings, _targets: list[str]) -> Report:
    try:
        login = service_account.Credentials.from_service_account_file(
            settings["GCP_KEY_FILE"], scopes=["https://www.googleapis.com/auth/cloud-platform"]
        )
        login.refresh(Request())
    except (OSError, ValueError):
        raise ServiceError("GCP_KEY_FILE is not a service account key file that can be opened.") from None
    except GoogleAuthError:
        raise ServiceError("Google Cloud refused the key, or could not be reached.") from None
    project = login.project_id
    report = Report(f"Project {project}")
    with web(headers={"Authorization": f"Bearer {login.token}"}) as client:

        def pages(url: str, items: str, **params: str) -> list[Any]:
            found: list[Any] = []
            while True:
                page = read(client, "Google Cloud", url, params=params)
                found += page.get(items, [])
                if not page.get("nextPageToken"):
                    return found
                params["pageToken"] = page["nextPageToken"]

        def buckets() -> None:
            store = "https://storage.googleapis.com/storage/v1/b"
            for name in (bucket["name"] for bucket in pages(store, "items", project=project)):
                report.checked += 1
                policy = read(client, "Google Cloud", f"{store}/{name}/iam")
                if any(PUBLIC & set(b.get("members", [])) for b in policy.get("bindings", [])):
                    report.add(
                        "critical", "Public storage bucket", f"gcp/storage/{name}",
                        "Anyone on the internet can open it.", "Remove allUsers and allAuthenticatedUsers.",
                    )  # fmt: skip

        def account_keys() -> None:
            base = "https://iam.googleapis.com/v1"
            for account in pages(f"{base}/projects/{project}/serviceAccounts", "accounts"):
                report.checked += 1
                url = f"{base}/{account['name']}/keys"
                keys = read(client, "Google Cloud", url, params={"keyTypes": "USER_MANAGED"})
                for key in keys.get("keys", []):
                    if age_in_days(key["validAfterTime"]) > OLD_KEY_DAYS and not key.get("disabled"):
                        report.add(
                            "medium", "Old service account key", f"gcp/iam/{account['email']}",
                            f"The key is more than {counted(OLD_KEY_DAYS, 'day')} old.",
                            "Create a new key, switch to it, then delete the old one.",
                        )  # fmt: skip

        _attempt(report, "storage buckets", buckets)
        _attempt(report, "service account keys", account_keys)
    return report
