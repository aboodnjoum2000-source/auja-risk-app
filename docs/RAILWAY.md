# Railway deployment configuration

The application is ready for Docker deployment from this directory. The `railway.json` file selects the Dockerfile, one replica, and the `/health` readiness endpoint.

Before the first deployment:

1. Create one app service and one persistent volume mounted at `/app/data`.
2. Set `DATA_DIR=/app/data`.
3. Set `ADMIN_EMAIL=aboodnjoum2000@gmail.com` and a private initial `ADMIN_PASSWORD` of 12–128 characters.
4. Generate a Railway public domain and set `APP_ORIGIN=https://<actual generated hostname>` exactly.
5. Set `NODE_ENV=production`, `PUBLIC_VIEWING=true`, and `RAILWAY_RUN_UID=0`. Railway mounts volumes as root, while the image defaults to the node user. The UID override is required for this image to write the volume.
6. Leave `TRUST_PROXY=false` unless the proxy's header handling is verified. Configure Railway's service port to match the injected `PORT`.
7. Deploy the directory including the prebuilt `dist` files. No GitHub repository is required for a CLI upload.
8. Confirm readiness, authentication, viewing, map writes, and persistence before reporting publication success.

This configuration does not create or authorize access to a Railway account. No credentials, account-specific IDs, or generated domain names are stored in it.

Official references:

- https://docs.railway.com/cli/deploying
- https://docs.railway.com/volumes
- https://docs.railway.com/config-as-code/reference
