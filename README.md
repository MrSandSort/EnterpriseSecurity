# Fieldwork Facilities Desk

Fieldwork is a maintenance request portal for a fictional campus. Report an issue, find it in the request queue, and track its status from open through resolution. The database starts with three example requests.

## Run locally

From the repository root, create the local database credentials once and start the stack with Docker Desktop running:

```sh
if [ ! -e .env ]; then
  (umask 077
    printf 'POSTGRES_PASSWORD=%s\nAPP_DB_PASSWORD=%s\n' \
      "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > .env
  )
fi
docker compose up --build --wait
```

Open the [Fieldwork homepage](http://127.0.0.1:8080/), [request queue](http://127.0.0.1:8080/requests), or [reporting guide](http://127.0.0.1:8080/help). If port 8080 is busy, add `WEB_PORT=8081` to `.env` and open [port 8081](http://127.0.0.1:8081/).

Use `docker compose stop` and `docker compose start` to check that requests survive a restart. PostgreSQL saves them in the named `facilities-data` volume. The credentials in `.env` are ignored by Git and initialized when the volume is created. Keep that file with the existing local volume.

## Architecture

```text
Browser → Nginx web frontend → Node.js API → PostgreSQL
```

- **Presentation.** React renders the homepage, queue, and guide. The root Dockerfile installs locked dependencies and compiles the frontend with Node and Vite in its build stage. The runtime stage copies the built files into Nginx and forwards same-origin `/api/` requests.
- **Application.** The Node.js API validates reports and status changes and uses parameterized SQL for all request data.
- **Data.** PostgreSQL stores requests, with a dedicated role limited to reading, inserting, and updating status. The API and database have no published host ports.

The current stack binds to the Mac's loopback address. It uses one shared queue without sign-in or staff permissions in the browser and is intended for local testing with fictional data.

## Frontend development

With the Docker stack running, run `npm ci` and `npm run dev` from the repository root. Open [Vite](http://localhost:5173/). Vite forwards API requests to the running stack on port 8080. Set `FIELDWORK_API_ORIGIN` when using a different port.
