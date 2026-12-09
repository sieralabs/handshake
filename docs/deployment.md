# VPS deployment

This runbook deploys Handshake as a Node.js process on a Linux VPS. It assumes the application has a production `build` and `start` script and that the repository's CI checks pass before release.

## Server layout

Use a dedicated deployment user and keep the application outside the web server's document root:

```text
/srv/handshake/
  current/       # active checkout or release
  shared/.env    # production-only environment file
```

Install Node.js LTS from the distribution's supported source. Keep the Node major version aligned with `.nvmrc` or the CI workflow when one is present. Open only SSH and the reverse-proxy ports in the VPS firewall.

## Release steps

Run these commands as the deployment user. Build and validate in a new release directory; switch `current` only after all checks pass:

```bash
set -euo pipefail
cd /srv/handshake
release="releases/$(git rev-parse --short FETCH_HEAD 2>/dev/null || date +%Y%m%d%H%M%S)"
mkdir -p "$release"
git clone --no-checkout . "$release"
git -C "$release" checkout <release-commit-or-tag>
ln -sfn /srv/handshake/shared/.env "$release/.env"
cd "$release"
npm ci
npm run lint
npm run typecheck
npm test
npm run build
ln -sfn "$release" /srv/handshake/current
sudo systemctl restart handshake && sudo systemctl --no-pager --full status handshake
```

Keep the previous release available until the new process passes its health check. After the restart, verify the public HTTPS URL and service journal before removing the previous release.

## Environment

Create `/srv/handshake/shared/.env` with mode `0600`. Set values appropriate for the deployment:

```dotenv
COINGECKO_BASE_URL=https://api.coingecko.com/api/v3
COINGECKO_API_KEY=
HELIUS_BASE_URL=https://api-mainnet.helius-rpc.com
HELIUS_API_KEY=
API_TIMEOUT_MS=8000
PORT=3000
```

Do not commit this file or print it in deployment logs. `HELIUS_BASE_URL` and `HELIUS_API_KEY` configure the Helius provider; they do not change a Solana wallet cluster. Cluster selection belongs to the wallet/RPC configuration in the application and must be checked separately.

## systemd service

Create `/etc/systemd/system/handshake.service` and replace the paths if the VPS uses a different layout:

```ini
[Unit]
Description=Handshake web application
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=handshake
Group=handshake
WorkingDirectory=/srv/handshake/current
EnvironmentFile=/srv/handshake/shared/.env
ExecStart=/usr/bin/npm run start
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true

[Install]
WantedBy=multi-user.target
```

Enable the service after creating it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now handshake
sudo journalctl -u handshake -f
```

The exact Node and npm paths vary by installation method. Confirm `ExecStart` with `command -v npm` for the `handshake` user.

## Reverse proxy and TLS

Point the public hostname to the VPS and proxy it to `127.0.0.1:3000`. Terminate TLS at Nginx, Caddy, or the hosting provider. Forward the original host and protocol headers, and configure the proxy's timeout and body-size limits for the application.

Do not expose the Node port directly to the public internet. Renew certificates automatically and test renewal before the first release.

## Health checks and rollback

After a release, verify the public HTTPS URL, inspect the service journal, and confirm that CoinGecko requests and Solana RPC calls use the intended environment. Check that wallet connection prompts show the expected cluster.

To roll back, check out the previous known-good release, reinstall its lockfile dependencies, rebuild it, and restart the service:

```bash
set -euo pipefail
cd /srv/handshake
ln -sfn /srv/handshake/releases/<previous-release> /srv/handshake/current
cd /srv/handshake/current
npm ci
npm run build
sudo systemctl restart handshake && sudo systemctl --no-pager --full status handshake
```

Keep application logs and VPS metrics outside the repository. Alert on repeated process restarts, upstream rate limits, failed RPC calls, and certificate renewal errors.
