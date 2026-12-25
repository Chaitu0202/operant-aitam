"""Local clock formats used across the app, such as "14:05"."""

from datetime import UTC, datetime, timedelta

#: The sample workspace's first scan began this long before the server started.
SCAN_BEGAN = datetime.now() - timedelta(minutes=48)


def clock_time(at: datetime | None = None) -> str:
    return (at or datetime.now()).strftime("%H:%M")


def clock_day(at: datetime | None = None) -> str:
    return (at or datetime.now()).strftime("%Y-%m-%d")


def clock_stamp(at: datetime | None = None) -> str:
    return (at or datetime.now()).strftime("%Y-%m-%d %H:%M:%S")


def iso(at: datetime | None = None) -> str:
    moment = (at or datetime.now()).astimezone(UTC)
    return moment.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def millis() -> int:
    return int(datetime.now().timestamp() * 1000)


def scan_moment(seconds: int) -> datetime:
    return SCAN_BEGAN + timedelta(seconds=seconds)


def days_ago(days: int, hour: int, minute: int, second: int = 0) -> datetime:
    then = datetime.now() - timedelta(days=days)
    return then.replace(hour=hour, minute=minute, second=second, microsecond=0)
