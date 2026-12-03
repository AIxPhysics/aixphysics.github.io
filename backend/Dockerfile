FROM python:3.11-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && groupadd --gid 10001 portal \
    && useradd --uid 10001 --gid 10001 --no-create-home portal \
    && mkdir -p /app/storage /app/seed-members \
    && chown 10001:10001 /app/storage
COPY portal ./portal
USER 10001:10001
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "portal.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--no-proxy-headers", "--limit-concurrency", "24", "--no-access-log"]
