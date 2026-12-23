#!/usr/bin/env bash
# Download the official Blood Linux x86_64 release, verify it against SHA256SUMS.txt, extract to BLOOD_TOOLCHAIN_DIR.
# Usage: BLOOD_VERSION=0.0.19 BLOOD_TAG=v0.0.19 bash scripts/install-toolchain.sh
set -euo pipefail

: "${BLOOD_VERSION:?BLOOD_VERSION is required}"
: "${BLOOD_TAG:?BLOOD_TAG is required}"

archive="blood-${BLOOD_VERSION}-linux-x86_64.tar.gz"
base="https://github.com/anomalyco/blood/releases/download/${BLOOD_TAG}"
dir="${BLOOD_TOOLCHAIN_DIR:-${HOME}/.cache/blood-ci/${BLOOD_VERSION}}"

if [ -x "${dir}/blood" ]; then
  echo "toolchain already present at ${dir}"
  "${dir}/blood" --version || true
  exit 0
fi

tmp="$(mktemp -d)"
trap 'rm -rf "${tmp}"' EXIT

echo "downloading ${archive}"
curl -fsSL --retry 3 --retry-delay 2 -o "${tmp}/${archive}" "${base}/${archive}"
curl -fsSL --retry 3 --retry-delay 2 -o "${tmp}/SHA256SUMS.txt" "${base}/SHA256SUMS.txt"

expected="$(grep "  ${archive}\$" "${tmp}/SHA256SUMS.txt" | awk '{print $1}')"
if [ -z "${expected}" ]; then
  echo "::error::${archive} not found in SHA256SUMS.txt"
  exit 1
fi
actual="$(sha256sum "${tmp}/${archive}" | awk '{print $1}')"
if [ "${actual}" != "${expected}" ]; then
  echo "::error::checksum mismatch for ${archive}: expected ${expected}, got ${actual}"
  exit 1
fi
echo "checksum verified: ${actual}"

rm -rf "${dir}"
mkdir -p "${dir}"
tar -xzf "${tmp}/${archive}" -C "${dir}"

if [ ! -x "${dir}/blood" ]; then
  echo "::error::blood binary not found at archive root; contents:"
  ls -la "${dir}"
  exit 1
fi
if [ ! -d "${dir}/std-store" ]; then
  echo "::warning::std-store directory not found at archive root; contents:"
  ls -la "${dir}"
fi

"${dir}/blood" --version
echo "toolchain ready at ${dir}"
