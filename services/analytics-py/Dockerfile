# Python 3.13 slim container for Cloud Run Jobs & local Docker worker (T-39, ADR-0003)
FROM python:3.13-slim

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY src ./src

ENV PYTHONPATH=/app/src
ENV PYTHONUNBUFFERED=1

ENTRYPOINT ["python", "-m", "analytics_py.cli"]
CMD ["--poll-interval", "5"]
