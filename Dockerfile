# syntax=docker/dockerfile:1

FROM node:24-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.14-slim AS app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
# GitPython runs the git program.
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/* \
  && useradd --system --uid 10001 --create-home netra \
  && install -d -o netra -g netra /data
WORKDIR /srv/netra/backend
# Libraries first, so that a code change does not install them again.
COPY backend/pyproject.toml backend/constraints.txt ./
RUN mkdir app && pip install -c constraints.txt .
COPY backend/alembic.ini ./
COPY backend/migrations ./migrations
COPY backend/app ./app
COPY --from=frontend /build/dist /srv/netra/frontend/dist
ENV HOST=0.0.0.0 NETRA_STORAGE_DIR=/data
USER netra
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s \
  CMD ["python", "-c", "import urllib.request as r; r.urlopen('http://127.0.0.1:3000/api/health', timeout=4)"]
CMD ["python", "-m", "app"]

# The same app with the extra scanners: docker build --target app-with-engines .
FROM zricethezav/gitleaks:v8.30.0 AS gitleaks
FROM trufflesecurity/trufflehog:3.100.2 AS trufflehog
FROM app AS app-with-engines
USER root
COPY --from=gitleaks /usr/bin/gitleaks /usr/local/bin/gitleaks
COPY --from=trufflehog /usr/bin/trufflehog /usr/local/bin/trufflehog
RUN pip install -c constraints.txt bandit \
  && python -m venv /opt/semgrep && /opt/semgrep/bin/pip install "semgrep>=1.120" \
  && ln -s /opt/semgrep/bin/semgrep /opt/semgrep/bin/pysemgrep /usr/local/bin/
ENV NETRA_ENGINES=bandit,semgrep,gitleaks,trufflehog
USER netra

# What a plain "docker build ." produces.
FROM app
