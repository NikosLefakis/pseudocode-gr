FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# Χωρίς δικαιώματα διαχειριστή μέσα στο container
RUN useradd --system --no-create-home app
USER app
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4", "--ws-max-size", "1000000", "--no-server-header"]
