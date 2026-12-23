FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FRONTEND_DIST=/srv/web UPLOAD_DIR=/data/uploads
WORKDIR /srv/app
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=web /web/dist /srv/web
RUN useradd --system app && mkdir -p /data/uploads && chown -R app /data
USER app
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && python -m app.cli init && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
