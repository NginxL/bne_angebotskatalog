#!/usr/bin/env bash
# Run the backend tests (test paths come from pytest.ini); extra arguments go to pytest
set -e

cd "$(dirname "$0")"

python -m pytest "$@"
