#!/usr/bin/env bash

is_immutable_mcp_image() {
  [[ "$1" =~ ^[^[:space:]@]+@sha256:[0-9a-f]{64}$ ]]
}
