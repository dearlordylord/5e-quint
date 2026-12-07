#!/usr/bin/env bash
set -euo pipefail

if (( $# != 1 )); then
  echo "usage: $0 <environment-file>" >&2
  exit 64
fi

# shellcheck source=operations/public-mcp/image-reference.sh
source "$(dirname "${BASH_SOURCE[0]}")/image-reference.sh"
environment_file="$1"
set -a
# shellcheck disable=SC1090
source "$environment_file"
set +a

case "${DND_MCP_ENVIRONMENT:-}" in
  staging | production) ;;
  *) echo "DND_MCP_ENVIRONMENT must be staging or production" >&2; exit 65 ;;
esac

required=(COMPOSE_PROJECT_NAME DND_MCP_DOMAIN DND_MCP_PUBLISHER_NAME DND_MCP_HOSTING_RECIPIENTS DND_MCP_STDERR_RETENTION DND_MCP_INGRESS_ACCESS_LOG_RETENTION DND_MCP_BUDGET_MONITORING DND_MCP_LOOPBACK_PORT DND_MCP_CADDY_CONFIG_DIRECTORY DND_MCP_OPERATIONS_DIRECTORY DND_MCP_SYSTEMD_DIRECTORY DND_MCP_IMAGE DND_MCP_RELEASE DND_MCP_STATE_DIRECTORY DND_MCP_RELEASE_DIRECTORY DND_MCP_METRICS_TOKEN DND_SAVED_SESSION_AUTHORIZATION_SECRET DND_MCP_FIXED_HOST_MONTHLY_USD DND_MCP_PUBLICATION_MODE)
for name in "${required[@]}"; do
  [[ -n "${!name:-}" ]] || { echo "$name is required" >&2; exit 65; }
done

case "$DND_MCP_BUDGET_MONITORING" in
  enabled)
    [[ "${DND_MCP_BUDGET_ALERT_RECIPIENT:-}" =~ ^[^[:space:]@]+@[^[:space:]@]+$ ]] || {
      echo "DND_MCP_BUDGET_ALERT_RECIPIENT must be an email address when budget monitoring is enabled" >&2
      exit 65
    }
    ;;
  disabled)
    [[ "${DND_MCP_BUDGET_ALERT_RECIPIENT:-notApplicable}" == notApplicable ]] || {
      echo "DND_MCP_BUDGET_ALERT_RECIPIENT must be notApplicable when budget monitoring is disabled" >&2
      exit 65
    }
    ;;
  *) echo "DND_MCP_BUDGET_MONITORING must be enabled or disabled" >&2; exit 65 ;;
esac

[[ "$DND_MCP_STATE_DIRECTORY" == /* ]] || {
  echo "DND_MCP_STATE_DIRECTORY must be absolute" >&2
  exit 65
}
[[ "$DND_MCP_STATE_DIRECTORY" == *"/$DND_MCP_ENVIRONMENT" ]] || {
  echo "DND_MCP_STATE_DIRECTORY must end in /$DND_MCP_ENVIRONMENT" >&2
  exit 65
}
[[ "$DND_MCP_RELEASE_DIRECTORY" == /* && "$DND_MCP_RELEASE_DIRECTORY" == *"/$DND_MCP_ENVIRONMENT" ]] || {
  echo "DND_MCP_RELEASE_DIRECTORY must be absolute and end in /$DND_MCP_ENVIRONMENT" >&2
  exit 65
}
for path_name in DND_MCP_CADDY_CONFIG_DIRECTORY DND_MCP_OPERATIONS_DIRECTORY DND_MCP_SYSTEMD_DIRECTORY; do
  [[ "${!path_name}" == /* ]] || { echo "$path_name must be absolute" >&2; exit 65; }
  [[ "${!path_name}" =~ ^/[A-Za-z0-9._/-]+$ ]] || { echo "$path_name contains unsupported characters" >&2; exit 65; }
done
[[ "$COMPOSE_PROJECT_NAME" == *"-$DND_MCP_ENVIRONMENT" ]] || {
  echo "COMPOSE_PROJECT_NAME must end in -$DND_MCP_ENVIRONMENT" >&2
  exit 65
}
is_immutable_mcp_image "$DND_MCP_IMAGE" || {
  echo "DND_MCP_IMAGE must use an immutable sha256 digest" >&2
  exit 65
}
[[ "$DND_MCP_RELEASE" =~ ^[0-9a-f]{40}$ ]] || {
  echo "DND_MCP_RELEASE must be the 40-character Git commit baked into the image" >&2
  exit 65
}
[[ "$DND_MCP_DOMAIN" != *example.test ]] || {
  echo "DND_MCP_DOMAIN must be a deployed host, not example.test" >&2
  exit 65
}
[[ "$DND_MCP_DOMAIN" =~ ^[a-z0-9.-]+$ ]] || { echo "DND_MCP_DOMAIN is invalid" >&2; exit 65; }
[[ "$DND_MCP_PUBLISHER_NAME" == *[![:space:]]* ]] || {
  echo "DND_MCP_PUBLISHER_NAME must contain a non-whitespace character" >&2
  exit 65
}
[[ "$DND_MCP_PUBLISHER_NAME" =~ ^[^[:space:]](.*[^[:space:]])?$ ]] || {
  echo "DND_MCP_PUBLISHER_NAME must not have surrounding whitespace" >&2
  exit 65
}
[[ "$DND_MCP_PUBLISHER_NAME" != replace-with-* && "$DND_MCP_PUBLISHER_NAME" != *'<'* && "$DND_MCP_PUBLISHER_NAME" != *'>'* ]] || {
  echo "DND_MCP_PUBLISHER_NAME must be the exact verified publisher identity" >&2
  exit 65
}
[[ "$DND_MCP_LOOPBACK_PORT" =~ ^[0-9]+$ ]] && (( DND_MCP_LOOPBACK_PORT > 1024 && DND_MCP_LOOPBACK_PORT < 65536 )) || {
  echo "DND_MCP_LOOPBACK_PORT must be between 1025 and 65535" >&2
  exit 65
}
[[ -d "$DND_MCP_STATE_DIRECTORY" && "$(stat -c %u "$DND_MCP_STATE_DIRECTORY")" == 1000 ]] || {
  echo "DND_MCP_STATE_DIRECTORY must exist and be owned by container UID 1000" >&2
  exit 65
}
[[ "$DND_MCP_FIXED_HOST_MONTHLY_USD" =~ ^[0-9]+([.][0-9]+)?$ ]] || {
  echo "DND_MCP_FIXED_HOST_MONTHLY_USD must be a non-negative number" >&2
  exit 65
}
(( ${#DND_SAVED_SESSION_AUTHORIZATION_SECRET} >= 32 )) || {
  echo "DND_SAVED_SESSION_AUTHORIZATION_SECRET must contain at least 32 characters" >&2
  exit 65
}
[[ "$DND_SAVED_SESSION_AUTHORIZATION_SECRET" != replace-with-* && "$DND_SAVED_SESSION_AUTHORIZATION_SECRET" != *'<'* && "$DND_SAVED_SESSION_AUTHORIZATION_SECRET" != *'>'* ]] || {
  echo "DND_SAVED_SESSION_AUTHORIZATION_SECRET must be a generated secret, not a placeholder" >&2
  exit 65
}

case "$DND_MCP_PUBLICATION_MODE" in
  disabled) ;;
  enabled)
    [[ "$DND_MCP_PUBLISHER_NAME" != "5e Quint developers" ]] || { echo "publication requires the verified publisher identity" >&2; exit 65; }
    [[ -n "${DND_OPENAI_APPS_CHALLENGE:-}" ]] || { echo "publication requires DND_OPENAI_APPS_CHALLENGE" >&2; exit 65; }
    ;;
  *) echo "DND_MCP_PUBLICATION_MODE must be disabled or enabled" >&2; exit 65 ;;
esac

docker compose --env-file "$environment_file" -f "$(dirname "$0")/compose.yaml" config --quiet
echo "Public MCP configuration is valid for $DND_MCP_ENVIRONMENT."
