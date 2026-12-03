# nginx

The single entry point of the stack: it publishes `${PORT}` and routes by path to the backend or the frontend.

## Configs

| File                  | Used by                  | `/` goes to                                        |
|-----------------------|--------------------------|----------------------------------------------------|
| `conf/nginx.conf`     | `docker-compose.yml`     | `frontend:80` (the built frontend container)       |
| `conf/nginx.dev.conf` | `docker-compose.dev.yml` | `host.docker.internal:5173` (Vite on the host)     |

Both replace the image's `/etc/nginx/nginx.conf` and route the backend paths the same way:

| Path            | Upstream                   | Notes                                       |
|-----------------|----------------------------|---------------------------------------------|
| `/api/`         | `backend:8000/api/`        | request bodies capped at 5 MB (uploads)     |
| `/public/`      | `backend:8000/public/`     | uploaded files (FastAPI's static mount)     |
| `/docs`         | `backend:8000/docs`        | Swagger UI                                  |
| `/redoc`        | `backend:8000/redoc`       | ReDoc                                       |
| `/openapi.json` | `backend:8000/openapi.json`| needed by both doc pages                    |
| `/`             | frontend (see above)       | everything else; the SPA handles its routes |

`/health` is not routed; it is reachable inside the compose network only.

The proxy headers (`Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`) are set once at server level. nginx
inherits `proxy_set_header` only into locations that set none themselves, so the dev `/` location, which adds the
WebSocket headers for Vite's HMR, repeats them.

## Dev: Vite on the host

The dev config expects Vite on the host at port 5173, listening on all interfaces:

```bash
cd frontend && npm run dev -- --host 0.0.0.0
```

Open the app through nginx (`http://localhost:${PORT}`), not through Vite's own port, so that `/api` works. HMR runs
over the same port.

## Checks

```bash
# syntax (the upstream names have to resolve, so map them to anything)
docker run --rm --add-host backend:127.0.0.1 --add-host frontend:127.0.0.1 \
  --add-host host.docker.internal:host-gateway \
  -v "$PWD/nginx/conf/nginx.conf:/etc/nginx/nginx.conf:ro" nginx:alpine nginx -t

# in the running stack
docker exec bne_nginx nginx -t
docker exec bne_nginx nginx -s reload
docker logs bne_nginx
```

nginx resolves the upstream host names at startup. If a service is missing (e.g. `frontend` in a compose file without
it), the container exits with `host not found in upstream`.
