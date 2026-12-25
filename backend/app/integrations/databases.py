"""Read-only checks of PostgreSQL, MySQL and MongoDB Atlas. They read settings, never your data."""

from urllib.parse import unquote, urlsplit

import httpx
import psycopg
import pymysql

from app.integrations.base import Report, ServiceError, Settings, counted, read, web


def check_postgres(settings: Settings, _targets: list[str]) -> Report:
    try:
        with psycopg.connect(settings["POSTGRES_CHECK_URL"], connect_timeout=10) as db:
            db.read_only = True

            def one(query: str) -> str:
                row = db.execute(query).fetchone()  # type: ignore[arg-type]
                return str(row[0]) if row else ""

            name = one("SELECT current_database()")
            place = f"postgresql/{name}"
            report = Report(f"Database {name}", checked=4)
            if one("SHOW ssl") != "on":
                report.add(
                    "high", "Database does not encrypt connections", place,
                    "Passwords and data can be read on the network.", "Set ssl = on with a certificate.", "ssl = off",
                )  # fmt: skip
            if one("SHOW password_encryption") == "md5":
                report.add(
                    "medium", "Database passwords use MD5", place, "MD5 is fast to crack.",
                    "Set password_encryption = scram-sha-256, then set each password again.",
                )  # fmt: skip
            if int(one("SELECT count(*) FROM pg_roles WHERE rolsuper AND rolcanlogin")) > 1:
                report.add(
                    "medium", "More than one all-powerful database user", place,
                    "Each of them can read and change everything.", "Give each app a user with only what it needs.",
                )  # fmt: skip
            if one("SELECT has_schema_privilege('public', 'public', 'CREATE')") == "True":
                report.add(
                    "medium", "Every database user can create tables", place,
                    "Any user can add objects that others then run.",
                    "Run: REVOKE CREATE ON SCHEMA public FROM PUBLIC.",
                )  # fmt: skip
            return report
    except (psycopg.Error, ValueError):
        raise ServiceError("Could not read PostgreSQL. Check POSTGRES_CHECK_URL.") from None


def check_mysql(settings: Settings, _targets: list[str]) -> Report:
    try:
        address = urlsplit(settings["MYSQL_CHECK_URL"])
        db = pymysql.connect(
            host=address.hostname or "", port=address.port or 3306, user=unquote(address.username or ""),
            password=unquote(address.password or ""), connect_timeout=10, read_timeout=20,
        )  # fmt: skip
    except (pymysql.MySQLError, OSError, ValueError, RuntimeError):
        raise ServiceError("Could not open MySQL. Check MYSQL_CHECK_URL, and that it is reachable.") from None
    place = f"mysql/{address.hostname}"
    report = Report(f"Server {address.hostname}")
    with db, db.cursor() as cursor:
        try:
            cursor.execute("SELECT @@require_secure_transport")
            report.checked += 1
            if not int((cursor.fetchone() or (0,))[0]):
                report.add(
                    "high", "Database accepts unencrypted connections", place,
                    "Passwords and data can be read on the network.", "Set require_secure_transport = ON.",
                )  # fmt: skip
        except pymysql.MySQLError:
            report.skipped.append("encryption setting")
        try:
            cursor.execute(
                "SELECT user, host, authentication_string = '' FROM mysql.user "
                "WHERE account_locked = 'N' AND plugin NOT IN ('auth_socket', 'unix_socket')"
            )
            for user, host, empty in cursor.fetchall():
                report.checked += 1
                if empty:
                    report.add(
                        "critical", "Database user without a password", f"{place}/{user or 'anonymous'}@{host}",
                        "Anyone who can reach the server can sign in.", "Set a password or remove the user.",
                    )  # fmt: skip
                elif user == "root" and host == "%":
                    report.add(
                        "high", "Root can sign in from anywhere", place,
                        "The most powerful user is open to the network.", "Allow root from localhost only.",
                    )  # fmt: skip
        except pymysql.MySQLError:
            report.skipped.append("user accounts")
    return report


def check_atlas(settings: Settings, _targets: list[str]) -> Report:
    base = f"https://cloud.mongodb.com/api/atlas/v2/groups/{settings['ATLAS_PROJECT_ID']}"
    login = httpx.DigestAuth(settings["ATLAS_PUBLIC_KEY"], settings["ATLAS_PRIVATE_KEY"])
    with web(auth=login, headers={"Accept": "application/vnd.atlas.2023-02-01+json"}) as client:
        clusters = read(client, "MongoDB Atlas", f"{base}/clusters?itemsPerPage=500")["results"]
        access = read(client, "MongoDB Atlas", f"{base}/accessList?itemsPerPage=500")["results"]
    report = Report(counted(len(clusters), "cluster"), checked=len(clusters) + len(access))
    for entry in access:
        if entry.get("cidrBlock") in ("0.0.0.0/0", "::/0"):
            report.add(
                "high", "Database reachable from anywhere", "mongodb/network access",
                "Only a password stands between the internet and your data.",
                "Allow only the addresses your apps use.", entry["cidrBlock"],
            )  # fmt: skip
    for cluster in clusters:
        if cluster.get("backupEnabled") is False:
            report.add(
                "medium", "Cluster has no backups", f"mongodb/{cluster['name']}",
                "Lost or encrypted data could not be restored.", "Turn on cloud backups.",
            )  # fmt: skip
    return report
