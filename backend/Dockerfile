FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

EXPOSE 8000

# Shell form so $PORT (injected by Render/Railway/most PaaS) is honored; falls
# back to 8000 for local `docker run` and docker-compose.
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
