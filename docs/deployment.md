# VPS deployment

This runbook deploys Handshake as a Node.js process on a Linux VPS. It assumes the application has a production `build` and `start` script and that the repository's CI checks pass before release. Run commands as the dedicated `handshake` deployment user unless prefixed with `sudo`.

## Server layout

Keep the application outside the web server's document root. Releases are immutable numbered directories; `current` is always a symlink to one release:

```text
/srv/handshake/
  releases/0001-<revision>/
  releases/0002-<revision>/
  current -> releases/0002-<revision>
  shared/.env
  shared/handshake.sqlite
```

Install Node.js LTS from the distribution's supported source. Keep the Node major version aligned with `.nvmrc` or CI. Open only SSH and reverse-proxy ports in the VPS firewall.

## One-time migration from the old checkout

If `/srv/handshake/current` is an existing directory rather than a symlink, stop the service and migrate it once before using the release procedure. Do not deploy over an unmigrated directory and do not delete it until the migrated release has passed its health check:

```bash
set -euo pipefail
cd /srv/handshake
sudo systemctl stop handshake
if sudo systemctl is-active --quiet handshake; then
  echo "Refusing migration: handshake service is still active" >&2
  exit 1
fi
if [ -L current ]; then
  echo "current is already a release symlink"
elif [ -d current ]; then
  mkdir -p releases
  migration="releases/0001-migrated-$(date +%Y%m%d%H%M%S)"
  mv current "$migration"
  ln -sfnT "$migration" current
elif [ ! -e current ]; then
  mapfile -t migrations < <(find /srv/handshake/releases -mindepth 1 -maxdepth 1 -type d -name '0001-migrated-*' -print | sort)
  if [ "${#migrations[@]}" -ne 1 ]; then
    echo "Cannot identify the exact migrated release; inspect /srv/handshake/releases before recovery" >&2
    exit 1
  fi
  migration="${migrations[0]}"
  ln -sfnT "$migration" current
  echo "Restored current -> $migration after an interrupted migration"
else
  echo "Missing /srv/handshake/current; create or restore it before continuing" >&2
  exit 1
fi
readlink -e current
```

If the command was interrupted after `mv` but before the symlink was created, rerun the migration block above. It finds the single exact `0001-migrated-*` directory and recreates `current` without moving anything again. If it cannot identify exactly one candidate, stop and inspect the release directories; do not restart the service until `readlink -e /srv/handshake/current` resolves to the intended migrated release and its health check passes.

Before restarting `handshake`, verify that the selected release is the intended `0001-migrated-*` release. Do not restart the service if this verification fails. Once it succeeds, restart and run the health checks; if any check fails, stop and investigate before proceeding:

```bash
set -euo pipefail
intended_migration="$(readlink -e /srv/handshake/current || true)"
case "$intended_migration" in
  /srv/handshake/releases/0001-migrated-*) ;;
  *) echo "Refusing restart: current is not the intended 0001-migrated release" >&2; exit 1 ;;
esac
sudo systemctl restart handshake
sudo systemctl is-active --quiet handshake
curl --fail --silent --show-error https://<public-hostname>/ >/dev/null
sudo journalctl -u handshake -n 100 --no-pager
```

Replace `<public-hostname>` with the configured HTTPS hostname. The `readlink` check must remain immediately before the restart so an interrupted or unexpected symlink change cannot be mistaken for a verified migration.

The migrated directory must be a numbered entry under `/srv/handshake/releases` and `current` must be a symlink. A deployment must reject any other layout:

```bash
test -L /srv/handshake/current
case "$(readlink -f /srv/handshake/current)" in
  /srv/handshake/releases/[0-9][0-9][0-9][0-9]-*) ;;
  *) echo "current does not point to a numbered release" >&2; exit 1;;
esac
```

## Release steps

Clone from the explicit repository source, fetch the requested revision, and verify that the checkout is exactly that revision. Never use the previous checkout or `.` as the clone source. The release number must be unique and monotonically increasing.

```bash
set -euo pipefail
cd /srv/handshake
test -L /srv/handshake/current
case "$(readlink -f /srv/handshake/current)" in
  /srv/handshake/releases/[0-9][0-9][0-9][0-9]-*) ;;
  *) echo "Refusing deployment: migrate /srv/handshake/current first" >&2; exit 1;;
esac
repository='https://github.com/sieralabs/handshake.git'
revision='<release-commit-or-tag>'
number='0003'
release="/srv/handshake/releases/${number}-$(printf '%s' "$revision" | tr '/:' '--' | cut -c1-40)"
test ! -e "$release"
mkdir -p /srv/handshake/releases

git clone --no-checkout "$repository" "$release"
git -C "$release" fetch --quiet origin "$revision"
git -C "$release" checkout --detach "$revision"
expected="$(git -C "$release" rev-parse "$revision^{commit}")"
actual="$(git -C "$release" rev-parse HEAD)"
test "$actual" = "$expected"
mkdir -p /srv/handshake/shared
ln -sfnT /srv/handshake/shared/.env "$release/.env"
cd "$release"
npm ci
npm run lint
npm run typecheck
npm test
npm run build

# Validate a deliberately limited EnvironmentFile subset. This parser rejects
# shell syntax, quotes, escapes, expansions, inline comments, whitespace, and
# continuations, then validates the exact values systemd will load for the
# accepted KEY=value lines. It never sources the file in Bash.
env_file=/srv/handshake/shared/.env
test -f "$env_file" && test "$(stat -c '%a' "$env_file")" = 600
python3 - "$env_file" <<'PY'
import re, sys
path = sys.argv[1]
values = {}
for number, raw in enumerate(open(path, encoding="utf-8"), 1):
    line = raw.rstrip("\n")
    if not line or line.startswith("#"):
        continue
    match = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)=([^\"'\\$#\s]*)", line)
    if not match:
        raise SystemExit(f"Unsupported systemd EnvironmentFile syntax at line {number}")
    values[match.group(1)] = match.group(2)
plan = values.get("COINGECKO_API_PLAN", "")
base = values.get("COINGECKO_BASE_URL", "")
if not values.get("COINGECKO_API_KEY", ""):
    raise SystemExit("COINGECKO_API_KEY is required by the Signal Card route")
if not values.get("HELIUS_API_KEY", ""):
    raise SystemExit("HELIUS_API_KEY is required for on-chain evidence")
if not plan or not base:
    raise SystemExit("COINGECKO_API_PLAN and COINGECKO_BASE_URL are required")
if plan == "demo":
    if base not in ("https://api.coingecko.com/api/v3", "https://api.coingecko.com/api/v3/"):
        raise SystemExit("Demo plan requires the demo CoinGecko base URL")
elif plan == "pro":
    if base not in ("https://pro-api.coingecko.com/api/v3", "https://pro-api.coingecko.com/api/v3/"):
        raise SystemExit("Pro plan requires the pro CoinGecko base URL")
else:
    raise SystemExit("Invalid CoinGecko plan/base URL")
import os
db_path = values.get("HANDSHAKE_DB_PATH", "")
if not db_path or not os.path.isabs(db_path):
    raise SystemExit("HANDSHAKE_DB_PATH must be a non-empty absolute path under /srv/handshake/shared")
db_real = os.path.realpath(db_path)
rel_real = os.path.realpath(os.getcwd())
if db_real == rel_real or db_real.startswith(rel_real + os.sep):
    raise SystemExit("HANDSHAKE_DB_PATH must point outside the immutable release directory")
db_parent = os.path.dirname(db_real)
if not os.path.isdir(db_parent) or not os.access(db_parent, os.W_OK):
    raise SystemExit(f"Database parent directory {db_parent} must exist and be writable")
PY

# Switch only after every check passes; -T prevents accidental directory nesting.
ln -sfnT "$release" /srv/handshake/current
sudo systemctl restart handshake
sudo systemctl --no-pager --full status handshake
```

Keep the previous release available until the new process passes its health check. If migrating an existing release-local `.data/handshake.sqlite`, back it up into `/srv/handshake/shared/handshake.sqlite` (`sqlite3 "$migration/.data/handshake.sqlite" ".backup '/srv/handshake/shared/handshake.sqlite'"`) while `handshake` is stopped and verify `chmod 600 /srv/handshake/shared/handshake.sqlite` before restarting. Verify the public HTTPS URL and service journal before removing an old release. Do not put secrets in the repository or print `/srv/handshake/shared/.env` in logs.

## Environment and CoinGecko plans

Create `/srv/handshake/shared/.env` with mode `0600`:

```dotenv
COINGECKO_API_PLAN=demo
COINGECKO_BASE_URL=https://api.coingecko.com/api/v3
COINGECKO_API_KEY=<set-secret>
HELIUS_BASE_URL=https://api-mainnet.helius-rpc.com
HELIUS_API_KEY=<set-secret>
API_TIMEOUT_MS=8000
HANDSHAKE_DB_PATH=/srv/handshake/shared/handshake.sqlite
PORT=3000
```

`COINGECKO_API_PLAN` must be `demo` or `pro`, and the active Signal Card route requires `COINGECKO_API_KEY` for both plans. For `demo`, use `https://api.coingecko.com/api/v3`; the key is sent in the `x-cg-demo-api-key` header. For `pro`, use `https://pro-api.coingecko.com/api/v3` (a trailing slash is also accepted); the server-only key is sent in `x-cg-pro-api-key`. The plan selector controls the header name, while `COINGECKO_BASE_URL` controls the endpoint; validate that the two values describe the same plan before a release. Never expose a paid key in browser code. `HELIUS_BASE_URL` and `HELIUS_API_KEY` configure Helius, and `HELIUS_API_KEY` is required for on-chain authority and holder evidence. These variables do not select a Solana wallet cluster.

## systemd service

Create `/etc/systemd/system/handshake.service`:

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

Enable it after creating it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now handshake
sudo journalctl -u handshake -f
```

## Reverse proxy and TLS

Point the public hostname to the VPS and proxy it to `127.0.0.1:3000`. Terminate TLS at Nginx, Caddy, or the hosting provider. Forward original host and protocol headers, configure proxy timeouts and body-size limits, and do not expose the Node port directly. The application uses `X-Real-IP` as its client rate-limit key, so the reverse proxy must overwrite `X-Real-IP` with the verified client address and must not pass through a client-supplied value. Also overwrite `X-Forwarded-For` with that address rather than appending to an untrusted incoming chain. Direct exposure of the Node port is not supported because clients could then influence forwarding headers.

For Nginx, use the equivalent of:

```nginx
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
# Direct-client ingress: the peer is the client.
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $remote_addr;
```

If TLS is terminated by a trusted hosting provider in front of Nginx, do not use `$remote_addr` as the client key because it may be the provider's shared address. Configure Nginx's `real_ip` module with only that provider's published ingress CIDRs, then use the module's verified address. Replace the placeholder with the provider's current ranges and keep the direct-connection overwrite when requests do not come from those peers:

```nginx
set_real_ip_from <TRUSTED_PROVIDER_CIDR>;
real_ip_header X-Forwarded-For;
real_ip_recursive on;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $remote_addr;
```

Do not enable this configuration for arbitrary peers. Before using this ingress mode, verify that the provider removes any client-supplied `X-Forwarded-For` chain and appends the actual client address. AWS Application Load Balancer uses append mode by default, but append alone retains the client-supplied chain and is not sufficient; use it only when a trusted upstream sanitizes the chain first. If a sanitizing proxy is used, add that proxy's published egress CIDRs to the Nginx `set_real_ip_from` allowlist alongside the other explicitly trusted ingress peers, and require it to forward the verified client address rather than the original untrusted chain. CIDR membership alone is not origin authentication: restrict the origin to the intended provider path with tenant-bound network or mTLS/authentication controls before trusting forwarded identity. Do not use preserve mode because it forwards client-supplied values unchanged. Update the allowlist from the provider's official documentation when its ingress ranges change.

## Health checks and rollback

After a release, verify the public HTTPS URL, inspect the service journal, confirm the selected CoinGecko plan/base URL/key header behavior, and confirm Solana RPC calls use the intended environment and cluster.

A rollback must prepare and validate the target release before changing `current`. Rollback targets must satisfy the current application requirements, including nonempty CoinGecko and Helius keys in the shared environment, and must match the selected provider plan and base URL. Stop rather than switching to a release with a different provider configuration:

```bash
set -euo pipefail
cd /srv/handshake
target='/srv/handshake/releases/<previous-numbered-release>'
test -d "$target" && test ! -L "$target"
case "$(basename "$target")" in [0-9][0-9][0-9][0-9]-*) ;; *) echo "target is not a numbered release" >&2; exit 1;; esac

stamp="$(date +%Y%m%d%H%M%S)-$$"
staging="/srv/handshake/releases/.rollback-$(basename "$target")-$stamp"
prepared="/srv/handshake/releases/$(basename "$target")-rollback-$stamp"
test ! -e "$staging" && test ! -e "$prepared"
mkdir "$staging"
cp -a "$target/." "$staging/"
test -f "$staging/package-lock.json"
ln -sfnT /srv/handshake/shared/.env "$staging/.env"
cd "$staging"
npm ci
npm run lint
npm run typecheck
npm test
npm run build
env_file=/srv/handshake/shared/.env
test -f "$env_file" && test "$(stat -c '%a' "$env_file")" = 600
# Validate the same restricted systemd EnvironmentFile subset used above; do
# not source the file in Bash because shell parsing is not systemd parsing.
python3 - "$env_file" <<'PY'
import re, sys
path = sys.argv[1]
values = {}
for number, raw in enumerate(open(path, encoding="utf-8"), 1):
    line = raw.rstrip("\n")
    if not line or line.startswith("#"):
        continue
    match = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)=([^\"'\\$#\s]*)", line)
    if not match:
        raise SystemExit(f"Unsupported systemd EnvironmentFile syntax at line {number}")
    values[match.group(1)] = match.group(2)
plan = values.get("COINGECKO_API_PLAN", "")
base = values.get("COINGECKO_BASE_URL", "")
if not values.get("COINGECKO_API_KEY", ""):
    raise SystemExit("COINGECKO_API_KEY is required by the Signal Card route")
if not values.get("HELIUS_API_KEY", ""):
    raise SystemExit("HELIUS_API_KEY is required for on-chain evidence")
if not plan or not base:
    raise SystemExit("COINGECKO_API_PLAN and COINGECKO_BASE_URL are required")
if plan == "demo":
    if base not in ("https://api.coingecko.com/api/v3", "https://api.coingecko.com/api/v3/"):
        raise SystemExit("Demo plan requires the demo CoinGecko base URL")
elif plan == "pro":
    if base not in ("https://pro-api.coingecko.com/api/v3", "https://pro-api.coingecko.com/api/v3/"):
        raise SystemExit("Pro plan requires the pro CoinGecko base URL")
else:
    raise SystemExit("Invalid CoinGecko plan/base URL")
import os
db_path = values.get("HANDSHAKE_DB_PATH", "")
if not db_path or not os.path.isabs(db_path):
    raise SystemExit("HANDSHAKE_DB_PATH must be a non-empty absolute path under /srv/handshake/shared")
db_real = os.path.realpath(db_path)
rel_real = os.path.realpath(os.getcwd())
if db_real == rel_real or db_real.startswith(rel_real + os.sep):
    raise SystemExit("HANDSHAKE_DB_PATH must point outside the immutable release directory")
db_parent = os.path.dirname(db_real)
if not os.path.isdir(db_parent) or not os.access(db_parent, os.W_OK):
    raise SystemExit(f"Database parent directory {db_parent} must exist and be writable")
PY

mv "$staging" "$prepared"
ln -sfnT "$prepared" /srv/handshake/current
sudo systemctl restart handshake
sudo systemctl --no-pager --full status handshake
```

After rollback, repeat the public URL, journal, provider, and wallet-cluster checks. Keep logs and metrics outside the repository and alert on repeated restarts, upstream rate limits, failed RPC calls, and certificate renewal errors.
