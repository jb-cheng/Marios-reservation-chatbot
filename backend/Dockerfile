FROM python:3.14-slim

# The image carries dependencies only. Source arrives by bind mount, so no layer
# contains application code or a key, and an edit never needs a rebuild.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"

RUN python -m venv /opt/venv

COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

WORKDIR /app/backend

# No --reload. uvicorn's reloader does not replace the worker on this project,
# so an edit lands on disk while the server keeps serving the previous code.
# Restart the service instead: docker compose restart api
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]