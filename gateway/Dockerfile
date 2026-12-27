FROM python:3.13-alpine
RUN apk upgrade --no-cache
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && rm -rf /usr/local/lib/python3.13/site-packages/pip /usr/local/lib/python3.13/site-packages/pip-*.dist-info /usr/local/lib/python3.13/ensurepip /usr/local/bin/pip*
COPY server.py .
USER 65534
CMD ["python","-m","uvicorn","server:app","--host","0.0.0.0","--port","3000","--http","h11","--lifespan","off","--no-proxy-headers","--no-access-log"]
