FROM python:3.13-alpine
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py .
USER 65534
CMD ["python","-m","uvicorn","server:app","--host","0.0.0.0","--port","3000","--http","h11","--lifespan","off","--no-proxy-headers","--no-access-log"]
