#!/usr/bin/env bash
# Cache the official Blood Linux x86_64 release archive, verify it against a freshly fetched
# SHA256SUMS.txt, and extract a clean toolchain into RUNNER_TEMP for this job.
# The extracted toolchain is never cached: the probe job runs untrusted code, so it must not be
# able to persist a modified compiler or std-store into later runs. A poisoned cached archive
# fails the checksum and is downloaded again.
# Usage: BLOOD_VERSION=0.0.19 BLOOD_TAG=v0.0.19 bash scripts/install-toolchain.sh
set -euo pipefail

: "${BLOOD_VERSION:?BLOOD_VERSION is required}"
: "${BLOOD_TAG:?BLOOD_TAG is required}"

archive="blood-${BLOOD_VERSION}-linux-x86_64.tar.gz"
base="https://github.com/anomalyco/blood/releases/download/${BLOOD_TAG}"
cache="${BLOOD_ARCHIVE_CACHE:-${HOME}/.cache/blood-ci/downloads/${BLOOD_TAG}}"
dir="${BLOOD_TOOLCHAIN_DIR:-${RUNNER_TEMP:-/tmp}/blood-toolchain/${BLOOD_VERSION}}"

mkdir -p "${cache}"
if [ ! -f "${cache}/${archive}" ]; then
  echo "downloading ${archive}"
  curl -fsSL --retry 3 --retry-delay 2 -o "${cache}/${archive}.part" "${base}/${archive}"
  mv "${cache}/${archive}.part" "${cache}/${archive}"
fi
# Always fetch the checksums fresh: a cached copy could be poisoned together with the archive.
curl -fsSL --retry 3 --retry-delay 2 -o "${cache}/SHA256SUMS.txt" "${base}/SHA256SUMS.txt"

verify() {
  local expected actual
  expected="$(grep "  ${archive}\$" "${cache}/SHA256SUMS.txt" | awk '{print $1}')"
  if [ -z "${expected}" ]; then
    echo "::error::${archive} not found in SHA256SUMS.txt"
    return 1
  fi
  actual="$(sha256sum "${cache}/${archive}" | awk '{print $1}')"
  if [ "${actual}" != "${expected}" ]; then
    echo "cached archive failed checksum: expected ${expected}, got ${actual}"
    return 1
  fi
  echo "checksum verified: ${actual}"
}

if ! verify; then
  echo "discarding cached archive and downloading again"
  rm -f "${cache}/${archive}"
  curl -fsSL --retry 3 --retry-delay 2 -o "${cache}/${archive}" "${base}/${archive}"
  verify
fi

rm -rf "${dir}"
mkdir -p "${dir}"
tar -xzf "${cache}/${archive}" -C "${dir}"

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
